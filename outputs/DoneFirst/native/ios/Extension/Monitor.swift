import DeviceActivity
import UserNotifications

final class Monitor: DeviceActivityMonitor {
    override func intervalDidStart(for activity: DeviceActivityName) {
        super.intervalDidStart(for:activity)
        LocalPolicy.apply()
    }
    override func eventDidReachThreshold(_ event: DeviceActivityEvent.Name, activity: DeviceActivityName) {
        super.eventDidReachThreshold(event,activity:activity)
        guard let p = LocalPolicy.policy else {return}
        let (date,day,_) = LocalPolicy.clock(p)
        let warning=event.rawValue.hasPrefix("early.")
        let id=warning ? String(event.rawValue.dropFirst(6)) : event.rawValue
        guard let rule=p.rules.first(where:{$0.id==id}),
              (rule.once.isEmpty ? rule.days.contains(day) : rule.once==date) else {return}
        let key=(warning ? "warning." : "hit.")+id
        let fresh=LocalPolicy.shared.string(forKey:key) != date
        LocalPolicy.shared.set(date,forKey:key)
        LocalPolicy.apply()
        guard fresh, !(date == p.date && (rule.done || p.skip == true)) else {return}
        if warning && LocalPolicy.shared.string(forKey:"hit."+id) == date {return}
        let content=UNMutableNotificationContent()
        content.title=warning ? "30 minutes of use left" : "Time limit reached"
        content.body=warning ? "Tap to complete the tasks early and keep access." : "Open DoneFirst to complete your tasks."
        content.sound = .default
        content.userInfo=["rule":id]
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier:id,content:content,trigger:nil),withCompletionHandler:nil)
    }
}
