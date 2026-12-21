import SwiftUI
import WebKit
import Security
import FamilyControls
import UserNotifications

private enum Credential {
    static var query: [String:Any] {
        [kSecClass as String:kSecClassGenericPassword,kSecAttrService as String:"family.daykey.policy",
         kSecAttrAccount as String:"device"]
    }
    static func replace(_ secret: String?) throws {
        SecItemDelete(query as CFDictionary)
        guard let secret else { return }
        var attributes = query
        attributes[kSecValueData as String] = Data(secret.utf8)
        attributes[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        guard SecItemAdd(attributes as CFDictionary,nil) == errSecSuccess else {
            throw URLError(.userAuthenticationRequired)
        }
    }
    static func get() -> String? {
        var request = query
        request[kSecReturnData as String] = true
        var output:CFTypeRef?
        guard SecItemCopyMatching(request as CFDictionary,&output) == errSecSuccess,
              let data = output as? Data else { return nil }
        return String(data:data,encoding:.utf8)
    }
}

@MainActor final class Controller: NSObject, ObservableObject, WKScriptMessageHandler, WKNavigationDelegate {
    static let main = Controller()
    private let settings = UserDefaults.standard
    private let host = Bundle.main.object(forInfoDictionaryKey:"DoneFirstHost") as! String
    private var origin: URL { URL(string:"https://"+host+"/")! }
    private var syncing = false
    private var scheduleError = false
    private var appID = ""
    private weak var browser: WKWebView?
    @Published var picking = false
    @Published var chosen = FamilyActivitySelection()
    @Published var loadFailed = false

    func makeBrowser() -> WKWebView {
        let config = WKWebViewConfiguration()
        config.userContentController.add(self,name:"daykey")
        let view = WKWebView(frame:.zero,configuration:config)
        view.navigationDelegate = self
        browser = view
        view.load(URLRequest(url:origin))
        return view
    }
    func retry() { loadFailed = false; browser?.load(URLRequest(url:origin)) }
    func webView(_ view:WKWebView,didFailProvisionalNavigation nav:WKNavigation!,withError error:Error) {
        loadFailed = true
    }
    func webView(_ view:WKWebView,decidePolicyFor action:WKNavigationAction,
                 decisionHandler:@escaping (WKNavigationActionPolicy)->Void) {
        if action.navigationType == .linkActivated,let link=action.request.url,link.scheme=="https",link.host=="play.google.com",link.path=="/store/apps/details" {
            UIApplication.shared.open(link)
        }
        decisionHandler(action.request.url == origin ? .allow : .cancel)
    }
    func message(_ text:String){
        guard let data = try? JSONEncoder().encode(text), let arg = String(data:data,encoding:.utf8) else { return }
        browser?.evaluateJavaScript("window.deviceFeedback("+arg+")",completionHandler:nil)
    }
    func pushReady(_ token:String){
        guard token.allSatisfy({$0.isHexDigit}) else{return}
        browser?.evaluateJavaScript("window.registerParentPush && window.registerParentPush('"+token+"')",completionHandler:nil)
    }
    func openPending(){
        guard let id=settings.string(forKey:"requestedRule"), id.allSatisfy({$0.isHexDigit}),let view=browser else{return}
        view.evaluateJavaScript("typeof window.openDoneFirstLimit === 'function' && (window.openDoneFirstLimit('"+id+"'), true)"){value,_ in
            if value as? Bool == true { self.settings.removeObject(forKey:"requestedRule") }
        }
    }
    func webView(_ view:WKWebView,didFinish navigation:WKNavigation!){openPending()}
    func userContentController(_ u:WKUserContentController,didReceive msg:WKScriptMessage) {
        guard msg.frameInfo.isMainFrame, msg.frameInfo.securityOrigin.host == host,
              msg.frameInfo.securityOrigin.protocol == "https", browser?.url == origin,
              let raw = msg.body as? String,
              let data = try? JSONDecoder().decode([String:String].self,from:Data(raw.utf8)) else { return }
        switch data["action"] {
        case "alerts":
            Task {
                let granted = (try? await UNUserNotificationCenter.current().requestAuthorization(options:[.alert,.sound,.badge])) ?? false
                if granted { UIApplication.shared.registerForRemoteNotifications() }
                else { message("Allow notifications for DoneFirst in Settings.") }
            }
        case "release": disconnect()
        case "connect":
            guard let secret = data["secret"], let device = data["device"] else { return }
            if settings.string(forKey:"device") != device { disconnect() }
            do { try Credential.replace(secret) } catch { message("Could not save this device key."); return }
            settings.set(device,forKey:"device")
            UIApplication.shared.registerForRemoteNotifications()
            Task { _ = await sync() }
        case "setup":
            guard let id = data["app"], !id.isEmpty else { message("Ask the parent to add an app first.");return }
            Task {
                do {
                    try await AuthorizationCenter.shared.requestAuthorization(for:.child)
                    appID = id
                    chosen = LocalPolicy.selection(id)
                    picking = true
                } catch { message("A Family Sharing guardian needs to authorize Screen Time.") }
            }
        default: break
        }
    }
    func commit(){
        guard !chosen.applicationTokens.isEmpty, chosen.categoryTokens.isEmpty, chosen.webDomainTokens.isEmpty,
              let data = try? JSONEncoder().encode(chosen) else {
            message("Choose individual apps only. Categories and websites are unsupported.")
            return
        }
        LocalPolicy.shared.set(data, forKey:"selection."+appID)
        LocalPolicy.shared.set(true, forKey:"enabled")
        picking = false
        if let p = LocalPolicy.policy { schedule(p); LocalPolicy.apply() }
        message(scheduleError ? "Selection saved. Check the number of schedules." : "App selection saved on this device.")
        Task { _ = await sync() }
    }
    private func disconnect(){
        try? Credential.replace(nil)
        settings.removeObject(forKey:"device")
        LocalPolicy.clear()
    }
    private func schedule(_ p:AccessPolicy){
        do { try LocalPolicy.installSchedule(p);scheduleError = false }
        catch { scheduleError = true }
    }
    func sync() async -> Bool {
        guard !syncing, let token = Credential.get() else { return false }
        syncing = true
        defer { syncing = false }
        var body = [String:Any]()
        if let p = LocalPolicy.policy {
            let date = LocalPolicy.clock(p).0
            body["date"] = date
            body["hits"] = LocalPolicy.hits(on:date)
            body["warnings"] = p.rules.compactMap { LocalPolicy.shared.string(forKey:"warning."+$0.id) == date ? $0.id : nil }
        }
        body["push"] = settings.string(forKey:"push")
        let active = LocalPolicy.shared.bool(forKey:"enabled") && AuthorizationCenter.shared.authorizationStatus == .approved
        let missing = LocalPolicy.policy?.apps.filter{LocalPolicy.selection($0.id).applicationTokens.isEmpty}.count ?? 0
        body["status"] = !active ? "iOS · needs Screen Time setup" : scheduleError ? "iOS · schedule error" :
            "iOS · Screen Time · \(missing) unmapped"
        do {
            var request = URLRequest(url: origin.appendingPathComponent("api/policy"),timeoutInterval:10)
            request.httpMethod = "POST"
            request.httpShouldHandleCookies = false
            request.setValue("application/json",forHTTPHeaderField:"Content-Type")
            request.setValue("Bearer "+token,forHTTPHeaderField:"Authorization")
            request.httpBody = try JSONSerialization.data(withJSONObject:body)
            let (data,res) = try await URLSession.shared.data(for:request)
            guard token == Credential.get(),let response = res as? HTTPURLResponse else { return false }
            if response.statusCode == 401 { disconnect();return false }
            guard response.statusCode == 200 else { return false }
            let next = try JSONDecoder().decode(AccessPolicy.self,from:data)
            let changed = LocalPolicy.shared.data(forKey:"policy") != data
            LocalPolicy.shared.set(data,forKey:"policy")
            LocalPolicy.shared.set(Date().timeIntervalSince1970,forKey:"lastSync")
            if active {
                if changed || scheduleError { schedule(next) }
                LocalPolicy.apply()
            }
            return true
        } catch { LocalPolicy.apply();return false }
    }
}
