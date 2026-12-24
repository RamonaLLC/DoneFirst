package family.daykey.app;

import android.app.*;
import android.app.role.RoleManager;
import android.app.admin.DevicePolicyManager;
import android.app.usage.*;
import android.content.*;
import android.content.pm.*;
import android.os.*;
import android.provider.Telephony;
import android.telecom.TelecomManager;
import java.io.*;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;
import static family.daykey.app.MainActivity.*;

public final class Monitor extends Service {
    private final ScheduledExecutorService executor=Executors.newSingleThreadScheduledExecutor();
    private final ScheduledExecutorService timer=Executors.newSingleThreadScheduledExecutor();
    private ScheduledFuture<?> pending;
    private volatile String status="Managed Android · starting";
    private volatile long catalogSentAt;
    private final BroadcastReceiver installs=new BroadcastReceiver(){
        @Override public void onReceive(Context c,Intent i){
            catalogSentAt=0;
            if(!executor.isShutdown())executor.execute(Monitor.this::sync);
        }
    };
    private boolean canFilterCalls(){return getSystemService(RoleManager.class).isRoleHeld(RoleManager.ROLE_CALL_REDIRECTION);}
    private static final String CHANNEL="daykey.controls";
    private boolean registered=false;
    static boolean visible(Context c){
        NotificationManager manager=c.getSystemService(NotificationManager.class);
        NotificationChannel existing=manager.getNotificationChannel(CHANNEL);
        return manager.areNotificationsEnabled()&&(existing==null||existing.getImportance()!=NotificationManager.IMPORTANCE_NONE);
    }
    static synchronized void pauseControls(Context c){
        SharedPreferences db=prefs(c);
        db.edit().putBoolean("active",false).putBoolean("gateCalls",false).remove("cache").remove("last").remove("exempt").commit();
        try{suspend(c,Collections.emptySet());}catch(Exception ignored){}
    }
    @Override public IBinder onBind(Intent i){return null;}
    @Override public void onCreate(){
        super.onCreate();
        if(!owner(this)||!visible(this)){pauseControls(this);stopSelf();return;}
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(CHANNEL,"Family controls",NotificationManager.IMPORTANCE_LOW));
        PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE);
        startForeground(19,new Notification.Builder(this,CHANNEL).setSmallIcon(R.drawable.key)
            .setContentTitle("DoneFirst parental monitoring is active").setContentText("Checking selected app usage and applying your parent’s rules").setOngoing(true).setContentIntent(open).build());
        IntentFilter filter=new IntentFilter(Intent.ACTION_PACKAGE_ADDED);filter.addAction(Intent.ACTION_PACKAGE_REMOVED);filter.addDataScheme("package");
        if(Build.VERSION.SDK_INT>=33)registerReceiver(installs,filter,Context.RECEIVER_EXPORTED);
        else registerReceiver(installs,filter);
        registered=true;
        executor.scheduleWithFixedDelay(this::sync,0,5,TimeUnit.SECONDS);
    }
    @Override public int onStartCommand(Intent i,int flags,int startId){return visible(this)&&prefs(this).getBoolean("active",false)?START_STICKY:START_NOT_STICKY;}
    @Override public void onDestroy(){if(registered)unregisterReceiver(installs);executor.shutdownNow();timer.shutdownNow();pauseControls(this);super.onDestroy();}
    private static Set<String> list(JSONArray arr)throws JSONException{
        Set<String> names=new HashSet<>();
        for(int i=0;i<arr.length();i++)names.add(arr.getString(i));
        return names;
    }
    private static synchronized int suspend(Context c,Set<String> desired) {
        SharedPreferences db=prefs(c);
        if(!owner(c))return -1;
        DevicePolicyManager dpm=c.getSystemService(DevicePolicyManager.class);
        ComponentName admin=new ComponentName(c,Owner.class);
        Set<String> current=new HashSet<>(db.getStringSet("suspended",Collections.emptySet()));
        int failures=0;
        for(boolean block:new boolean[]{false,true}) {
            Set<String> delta=new HashSet<>(block?desired:current);
            delta.removeAll(block?current:desired);
            if(delta.isEmpty())continue;
            String[] errors=dpm.setPackagesSuspended(admin,delta.toArray(new String[0]),block);
            failures+=errors.length;delta.removeAll(Arrays.asList(errors));
            if(block)current.addAll(delta);else current.removeAll(delta);
            db.edit().putStringSet("suspended",new HashSet<>(current)).commit();
        }
        return failures;
    }
    static synchronized boolean release(Context c){
        SharedPreferences db=prefs(c);
        db.edit().putBoolean("active",false).putBoolean("gateCalls",false).remove("cache").remove("last").remove("secret").remove("exempt").commit();
        try{int failures=suspend(c,Collections.emptySet());if(failures>0)return false;}
        catch(Exception e){return false;}
        db.edit().clear().commit();return true;
    }
    private Set<String> eligible(){
        PackageManager pm=getPackageManager();Set<String> packages=new HashSet<>();
        Intent i=new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        for(ResolveInfo app:pm.queryIntentActivities(i,0)){
            ApplicationInfo info=app.activityInfo.applicationInfo;
            if((info.flags&ApplicationInfo.FLAG_SYSTEM)==0||Arrays.asList("com.android.chrome","com.google.android.youtube","com.google.android.googlequicksearchbox","com.sec.android.app.sbrowser","org.mozilla.firefox","com.microsoft.emmx").contains(info.packageName))packages.add(info.packageName);
        }
        packages.remove(getPackageName());
        packages.remove(getSystemService(TelecomManager.class).getDefaultDialerPackage());
        packages.remove(Telephony.Sms.getDefaultSmsPackage(this));
        Intent home=new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
        for(ResolveInfo item:pm.queryIntentActivities(home,0))packages.remove(item.activityInfo.packageName);
        return packages;
    }
    private boolean usageAllowed(){
        return getSystemService(AppOpsManager.class).unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS,android.os.Process.myUid(),getPackageName())==AppOpsManager.MODE_ALLOWED;
    }
    private JSONArray catalog() throws JSONException {
        JSONArray out=new JSONArray();
        PackageManager pm=getPackageManager();
        for(String pkg:new TreeSet<>(eligible())){
            if(out.length()>=500)break;
            try {
                ApplicationInfo info=pm.getApplicationInfo(pkg,0);
                String label=pm.getApplicationLabel(info).toString();
                CharSequence category=ApplicationInfo.getCategoryTitle(this,info.category);
                out.put(new JSONObject().put("name",label).put("pkg",pkg).put("category",category==null?"App":category.toString()));
            } catch(PackageManager.NameNotFoundException ignored){}
        }
        return out;
    }
    // Reconstruct foreground intervals since family midnight. Scan before midnight for an app left open.
    private Map<String,Long> usage(long start,long now,Set<String> packages,Set<String> running){
        Map<String,Long> spent=new HashMap<>(),active=new HashMap<>();
        if(!usageAllowed())return spent;
        UsageEvents stream=getSystemService(UsageStatsManager.class).queryEvents(start-86400000L,now);
        UsageEvents.Event ev=new UsageEvents.Event();
        while(stream!=null&&stream.hasNextEvent()){
            stream.getNextEvent(ev);String name=ev.getPackageName();long at=ev.getTimeStamp();
            int event=ev.getEventType();
            if(event==UsageEvents.Event.SCREEN_NON_INTERACTIVE||event==UsageEvents.Event.DEVICE_SHUTDOWN){
                for(String a:active.keySet())spent.merge(a,Math.max(0L,at-active.get(a)),Long::sum);
                active.clear();continue;
            }
            if(!packages.contains(name))continue;
            if(event==UsageEvents.Event.ACTIVITY_RESUMED)active.putIfAbsent(name,Math.max(at,start));
            else if(event==UsageEvents.Event.ACTIVITY_PAUSED||event==UsageEvents.Event.ACTIVITY_STOPPED){
                Long since=active.remove(name);
                if(since!=null)spent.merge(name,Math.max(0L,at-since),Long::sum);
            }
        }
        running.addAll(active.keySet());
        for(String a:active.keySet())spent.merge(a,Math.max(0L,now-active.get(a)),Long::sum);
        return spent;
    }
    // Recheck near a local boundary without waiting for an HTTPS request. Verify actual use
    // again when it arrives because the child may have switched apps in the meantime.
    private void atBoundary(long when){
        if(pending!=null)pending.cancel(false);
        long delay=when-System.currentTimeMillis();
        if(delay>20000||timer.isShutdown())return;
        pending=timer.schedule(()->{
            try{
                synchronized(Monitor.this){
                    SharedPreferences db=prefs(this);
                    String secret=db.getString("secret",""),raw=db.getString("cache","");
                    long age=System.currentTimeMillis()-db.getLong("last",0);
                    if(secret.isEmpty()||raw.isEmpty()||age<0||age>=86400000L||
                       !db.getBoolean("active",false)||!owner(this)||!visible(this))return;
                    evaluate(new JSONObject(raw),secret);
                }
            }catch(Exception ignored){status="Android · local schedule error";}
        },Math.max(80L,delay),TimeUnit.MILLISECONDS);
    }
    private synchronized JSONObject evaluate(JSONObject policy,String secret)throws Exception{
        if(!visible(this)||!prefs(this).getBoolean("active",false))throw new IOException("Visible parent controls are required");
        ZoneId zone=ZoneId.of(policy.getString("zone"));
        ZonedDateTime now=ZonedDateTime.now(zone);
        String date=now.toLocalDate().toString(),clock=now.format(DateTimeFormatter.ofPattern("HH:mm",Locale.ROOT));
        long start=now.toLocalDate().atStartOfDay(zone).toInstant().toEpochMilli();
        long next=now.toLocalDate().plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli();
        boolean same=date.equals(policy.getString("date"));
        Set<String> apps=eligible(),locked=new HashSet<>();Map<String,String> map=new HashMap<>();
        JSONArray catalog=policy.getJSONArray("apps"),rules=policy.getJSONArray("rules"),hits=new JSONArray();
        JSONObject totals=new JSONObject();JSONArray warnings=new JSONArray();
        boolean skip=same&&policy.optBoolean("skip"),gateCalls=false;
        long sampled=System.currentTimeMillis();
        Set<String> running=new HashSet<>();
        // Collect/send usage only for apps explicitly covered by a usage-limit rule.
        Set<String> tracked=new HashSet<>();Set<String> trackedIds=new HashSet<>();boolean allTracked=false;
        for(int i=0;i<rules.length();i++){
            JSONObject r=rules.getJSONObject(i);
            if(r.optInt("interval",r.optInt("minutes"))<=0)continue;
            Set<String> ids=list(r.getJSONArray("targets"));
            if(ids.contains("all")||ids.contains("*"))allTracked=true;else trackedIds.addAll(ids);
        }
        for(int i=0;i<catalog.length();i++){
            JSONObject a=catalog.getJSONObject(i);String pkg=a.optString("pkg");
            if(apps.contains(pkg)&&(allTracked||trackedIds.contains(a.getString("id"))))tracked.add(pkg);
        }
        if(allTracked)tracked.addAll(apps);
        Map<String,Long> spent=usage(start,sampled,tracked,running);
        int missing=0;
        for(int i=0;i<catalog.length();i++){
            JSONObject a=catalog.getJSONObject(i);String pkg=a.optString("pkg"),id=a.getString("id");
            if(apps.contains(pkg)){map.put(id,pkg);if(tracked.contains(pkg))totals.put(id,spent.getOrDefault(pkg,0L)/60000L);}
            else missing++;
            if(!skip&&apps.contains(pkg)&&("denied".equals(a.optString("review"))||
              ("pending".equals(a.optString("review"))&&policy.optBoolean("hold",true))))locked.add(pkg);
        }
        if(!skip&&policy.optBoolean("hold",true)&&prefs(this).getBoolean("baseline",false)){
            Set<String> unknown=new HashSet<>(apps);unknown.removeAll(map.values());locked.addAll(unknown);
        }
        for(int i=0;i<rules.length();i++){
            JSONObject r=rules.getJSONObject(i);
            boolean day=r.getString("once").isEmpty()?list(r.getJSONArray("days")).contains(""+(now.getDayOfWeek().getValue()%7)):date.equals(r.getString("once"));
            boolean photoHold=r.optBoolean("photoHold");
            if(skip||(!photoHold&&(!day||(same&&r.getBoolean("done")))))continue;
            if(!photoHold&&clock.compareTo(r.getString("time"))<0){
                long scheduled=now.toLocalDate().atTime(LocalTime.parse(r.getString("time"))).atZone(zone).toInstant().toEpochMilli();
                if(scheduled>now.toInstant().toEpochMilli())next=Math.min(next,scheduled);
                continue;
            }
            Set<String> ids=list(r.getJSONArray("targets")),targets=new HashSet<>();
            if(ids.contains("*")||ids.contains("all"))targets.addAll(apps);
            else for(String id:ids)if(map.containsKey(id))targets.add(map.get(id));
            long ms=0;for(String pkg:targets)ms+=spent.getOrDefault(pkg,0L);
            int interval=r.optInt("interval",r.getInt("minutes"));
            int limit=same?r.getInt("minutes"):interval;
            String rid=r.getString("id"),slot=same?r.optString("slot",rid):rid;
            if(same)ms+=r.optLong("otherMinutes",0)*60000L;
            int warnAt=same?r.optInt("warnAt",Math.max(0,limit-30)):Math.max(0,limit-30);
            boolean reached=ms>=limit*60000L||(same&&r.getBoolean("hit"));
            boolean due=photoHold||reached;
            boolean warn=limit>0&&!due&&(ms>=warnAt*60000L||(same&&r.optBoolean("early")));
            if(warn)warnings.put(slot);
            if(limit>0&&!due){
                long delta=(warn?limit:warnAt)*60000L-ms;
                int consuming=0;
                for(String pkg:targets)if(running.contains(pkg))consuming++;
                if(delta>0&&consuming>0)next=Math.min(next,sampled+(delta+consuming-1L)/consuming);
            }
            if(!skip&&limit>0&&!photoHold&&(warn||due)){
                String key=(warn?"warn.":"due.")+rid;
                String stamp=date+"."+slot;
                if(!stamp.equals(prefs(this).getString(key,""))){
                    Notices.send(this,warn?"Time almost up":"Time limit reached",warn?
                      "Up to "+Math.min(30,interval)+" minutes left. Tap to finish early.":"Tap to complete the required tasks in DoneFirst.",rid,rid.hashCode());
                    prefs(this).edit().putString(key,stamp).apply();
                }
            }
            if(due){
                if(!skip&&(ids.contains("calls")||ids.contains("all")))gateCalls=true;
                locked.addAll(targets);
                if(limit>0&&reached)hits.put(slot);
            }
        }
        synchronized(Monitor.class){
            if(!secret.equals(prefs(this).getString("secret",""))||!visible(this)||!prefs(this).getBoolean("active",false))throw new IOException();
            if(skip)locked.clear();
            JSONArray numbers=policy.optJSONArray("numbers");
            prefs(this).edit().putBoolean("gateCalls",gateCalls&&canFilterCalls()&&numbers!=null&&numbers.length()>0)
              .putString("exempt",numbers==null?"[]":numbers.toString()).apply();
            int errors=suspend(this,locked);
            status="Android · "+(errors==0?locked.size()+" suspended":errors+" errors")+(usageAllowed()?"":" · needs usage access")+(missing==0?"":" · "+missing+" unmapped");
            if(gateCalls)status+=canFilterCalls()?" · outgoing filter":" · calls unavailable";
        }
        atBoundary(next);
        return new JSONObject().put("date",date).put("totals",totals).put("hits",hits).put("warnings",warnings).put("status",status);
    }
    private void sync(){
        SharedPreferences db=prefs(this);
        String secret=db.getString("secret","");
        if(secret.isEmpty()||!owner(this)||!db.getBoolean("active",false)||!visible(this)){pauseControls(this);stopSelf();return;}
        HttpsURLConnection conn=null;
        try{
            String cache=db.getString("cache","");
            JSONObject body=new JSONObject().put("status",status);
            if(!cache.isEmpty()){
                long age=System.currentTimeMillis()-db.getLong("last",0);
                if(age>=0&&age<86400000L)body=evaluate(new JSONObject(cache),secret);
                else {
                    // A lost service or revoked child consent must never strand a device indefinitely.
                    suspend(this,Collections.emptySet());db.edit().putBoolean("gateCalls",false).apply();
                    status="Parent policy offline or expired — local restrictions released";
                }
            }
            if(!visible(this)){pauseControls(this);stopSelf();return;}
            body.put("visible",true);body.put("calls",canFilterCalls());
            if(System.currentTimeMillis()-catalogSentAt>60000L)body.put("catalog",catalog());
            conn=(HttpsURLConnection)new URL(WifiEntry.origin(this)+"/api/policy").openConnection();
            WifiEntry.attach(this,conn);
            conn.setInstanceFollowRedirects(false);conn.setConnectTimeout(4500);conn.setReadTimeout(5000);
            conn.setRequestMethod("POST");conn.setRequestProperty("Authorization","Bearer "+secret);
            conn.setRequestProperty("Content-Type","application/json");conn.setDoOutput(true);
            try(OutputStream out=conn.getOutputStream()){out.write(body.toString().getBytes(StandardCharsets.UTF_8));}
            int code=conn.getResponseCode();
            if(code==401){
                synchronized(Monitor.class){if(secret.equals(db.getString("secret",""))){release(this);stopSelf();}}return;
            }
            if(code==403){pauseControls(this);stopSelf();return;}
            if(code!=200)return;
            String raw;
            try(BufferedReader reader=new BufferedReader(new InputStreamReader(conn.getInputStream(),StandardCharsets.UTF_8))){
                raw=reader.readLine();
            }
            JSONObject next=new JSONObject(raw);
            if(body.has("catalog")){catalogSentAt=System.currentTimeMillis();db.edit().putBoolean("baseline",true).apply();}
            synchronized(this){
                if(!secret.equals(db.getString("secret","")))return;
                db.edit().putLong("last",System.currentTimeMillis()).putString("cache",raw).apply();
                if(!raw.equals(cache))evaluate(next,secret);
            }
        }catch(Exception e){status="Android · sync or policy error";}
        finally{if(conn!=null)conn.disconnect();}
    }
}
