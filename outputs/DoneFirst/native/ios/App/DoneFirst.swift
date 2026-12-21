import SwiftUI
import WebKit
import FamilyControls
import UserNotifications

final class Notifications: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application:UIApplication,didFinishLaunchingWithOptions options:[UIApplication.LaunchOptionsKey:Any]? = nil)->Bool{
        UNUserNotificationCenter.current().delegate=self
        return true
    }
    func userNotificationCenter(_ center:UNUserNotificationCenter,didReceive response:UNNotificationResponse,
                                withCompletionHandler done:@escaping ()->Void){
        if let id=response.notification.request.content.userInfo["rule"] as? String {
            UserDefaults.standard.set(id,forKey:"requestedRule")
            Task { @MainActor in Controller.main.openPending(); _ = await Controller.main.sync() }
        }
        done()
    }
    func application(_ application:UIApplication, didRegisterForRemoteNotificationsWithDeviceToken token:Data){
        UserDefaults.standard.set(token.map{String(format:"%02x",$0)}.joined(),forKey:"push")
        Task { @MainActor in
            Controller.main.pushReady(token.map{String(format:"%02x",$0)}.joined())
            _ = await Controller.main.sync()
        }
    }
    func application(_ application:UIApplication,didReceiveRemoteNotification userInfo:[AnyHashable:Any],
                     fetchCompletionHandler done:@escaping (UIBackgroundFetchResult)->Void) {
        Task { let ok = await Controller.main.sync();done(ok ? .newData : .noData) }
    }
}
struct WebClient: UIViewRepresentable {
    func makeUIView(context:Context) -> WKWebView { Controller.main.makeBrowser() }
    func updateUIView(_ uiView: WKWebView, context:Context) {}
}
@main struct DoneFirstApp: App {
    @UIApplicationDelegateAdaptor(Notifications.self) var notifications
    @StateObject private var control = Controller.main
    @Environment(\.scenePhase) var phase
    var body: some Scene {
        WindowGroup {
            WebClient()
                .overlay {
                    if control.loadFailed {
                        VStack(spacing:16){
                            Text("Can’t reach your family service.")
                            Button("Retry"){control.retry()}.buttonStyle(.borderedProminent)
                        }
                        .frame(maxWidth:.infinity,maxHeight:.infinity).background(.background)
                    }
                }
                .sheet(isPresented:$control.picking){
                    NavigationStack {
                        FamilyActivityPicker(selection:$control.chosen)
                            .navigationTitle("Choose individual apps")
                            .navigationBarTitleDisplayMode(.inline)
                            .toolbar {
                                ToolbarItem(placement:.cancellationAction){Button("Cancel"){control.picking = false}}
                                ToolbarItem(placement:.confirmationAction){Button("Save"){control.commit()}}
                            }
                    }
                }
                .task(id:phase){
                    while !Task.isCancelled && phase == .active {
                        _ = await control.sync()
                        do { try await Task.sleep(for:.seconds(6)) } catch { break }
                    }
                }
        }
    }
}
