import Foundation
import FamilyControls
import DeviceActivity
import ManagedSettings

struct AccessPolicy: Codable {
    struct App: Codable { let id, name: String; let review:String? }
    struct Rule: Codable {
        let id, once, time: String
        let days: [Int]
        let targets: [String]
        let done, hit, locked: Bool
        let minutes: Int
    }
    let date, zone: String
    let skip, hold:Bool?
    let rules: [Rule]
    let apps: [App]
}

// Only the child app and its extension can read the local selection. App tokens never go to the server.
enum LocalPolicy {
    static let shared = UserDefaults(suiteName: Bundle.main.object(forInfoDictionaryKey: "DoneFirstGroup") as! String)!
    static let store = ManagedSettingsStore(named: .init("DoneFirst"))
    static let center = DeviceActivityCenter()
    static var policy: AccessPolicy? {
        guard let data = shared.data(forKey: "policy") else { return nil }
        return try? JSONDecoder().decode(AccessPolicy.self, from: data)
    }
    static func selection(_ id: String) -> FamilyActivitySelection {
        if let data = shared.data(forKey: "selection." + id),
           let saved = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data) {
            return saved
        }
        return FamilyActivitySelection()
    }
    static func tokens(_ r: AccessPolicy.Rule, _ p: AccessPolicy) -> Set<ApplicationToken> {
        let ids = r.targets.contains("*") || r.targets.contains("all") ? p.apps.map(\.id) : r.targets
        return ids.reduce(into: Set<ApplicationToken>()) { $0.formUnion(selection($1).applicationTokens) }
    }
    static func clock(_ p: AccessPolicy) -> (String, Int, String) {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: p.zone) ?? .current
        let x = calendar.dateComponents([.year,.month,.day,.weekday,.hour,.minute], from: Date())
        return (String(format:"%04d-%02d-%02d", x.year!,x.month!,x.day!),x.weekday! - 1,
                String(format:"%02d:%02d",x.hour!,x.minute!))
    }
    static func hits(on date: String) -> [String] {
        guard let p = policy else { return [] }
        return p.rules.compactMap { shared.string(forKey:"hit."+$0.id) == date ? $0.id : nil }
    }
    static func apply() {
        guard let p = policy, shared.bool(forKey:"enabled"),
              Date().timeIntervalSince1970 - shared.double(forKey:"lastSync") < 86400 else {
            store.clearAllSettings()
            return
        }
        let (date,weekday,now) = clock(p)
        if p.skip == true && p.date == date {store.clearAllSettings();return}
        var blocked = Set<ApplicationToken>()
        for app in p.apps where app.review == "denied" || (app.review == "pending" && p.hold != false) {
            blocked.formUnion(selection(app.id).applicationTokens)
        }
        for rule in p.rules {
            if date == p.date && rule.done { continue }
            if (rule.once.isEmpty ? !rule.days.contains(weekday) : rule.once != date) { continue }
            if now < rule.time { continue }
            if rule.minutes > 0 && !(date == p.date && rule.hit) && shared.string(forKey:"hit."+rule.id) != date { continue }
            blocked.formUnion(tokens(rule,p))
        }
        store.shield.applications = blocked.isEmpty ? nil : blocked
    }
    static func installSchedule(_ p: AccessPolicy) throws {
        center.stopMonitoring()
        var events = [DeviceActivityEvent.Name:DeviceActivityEvent]()
        for rule in p.rules where rule.minutes > 0 {
            let apps = tokens(rule,p)
            guard !apps.isEmpty else { continue }
            events[.init(rule.id)] = DeviceActivityEvent(applications: apps,
                threshold: DateComponents(minute:rule.minutes), includesPastActivity:true)
            if rule.minutes > 30 {
                events[.init("early."+rule.id)] = DeviceActivityEvent(applications: apps,
                    threshold:DateComponents(minute:rule.minutes-30),includesPastActivity:true)
            }
        }
        let zone = TimeZone(identifier:p.zone) ?? .current
        func at(_ h:Int,_ m:Int,_ s:Int = 0) -> DateComponents {
            DateComponents(timeZone:zone,hour:h,minute:m,second:s)
        }
        let daily = DeviceActivitySchedule(intervalStart:at(0,0), intervalEnd:at(23,59,59), repeats:true)
        try center.startMonitoring(.init("daily"), during:daily, events:events)
        for value in Set(p.rules.map(\.time)) where value != "00:00" {
            let hm = value.split(separator:":").compactMap { Int($0) }
            guard hm.count == 2 else { continue }
            // A full hour avoids invalid short intervals near midnight. Only the start triggers a new gate.
            let schedule = DeviceActivitySchedule(intervalStart:at(hm[0],hm[1]),
                intervalEnd:at((hm[0]+1)%24,hm[1]), repeats:true)
            try center.startMonitoring(.init("start."+value),during:schedule)
        }
    }
    static func clear(){
        shared.set(false,forKey:"enabled")
        center.stopMonitoring()
        store.clearAllSettings()
        if let p = policy {
            for app in p.apps { shared.removeObject(forKey:"selection."+app.id) }
            for rule in p.rules { shared.removeObject(forKey:"hit."+rule.id) }
        }
        shared.removeObject(forKey:"policy")
    }
}
