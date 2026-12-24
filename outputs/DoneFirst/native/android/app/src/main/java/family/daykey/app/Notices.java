package family.daykey.app;

import android.app.*;
import android.app.job.*;
import android.content.*;
import java.net.URL;
import java.io.*;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;
import org.json.JSONArray;

/** The periodic parent digest uses a read-only credential. The foreground inbox has every event. */
public final class Notices extends JobService {
    private static final int JOB=113;
    private static final String CH="daykey.activity";
    static void send(Context context,String title,String message,String rule,int code){
        send(context,title,message,rule,code,null);
    }
    private static void send(Context context,String title,String message,String rule,int code,String notice){
        NotificationManager manager=context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CH,"Family activity",NotificationManager.IMPORTANCE_HIGH));
        if(!manager.areNotificationsEnabled())return;
        Intent show=new Intent(context,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if(rule!=null)show.putExtra("rule",rule);
        if(notice!=null)show.putExtra("notice",notice);
        PendingIntent open=PendingIntent.getActivity(context,code,show,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        Notification n=new Notification.Builder(context,CH).setSmallIcon(R.drawable.key).setContentTitle(title)
             .setContentText(message).setStyle(new Notification.BigTextStyle().bigText(message)).setAutoCancel(true)
             .setContentIntent(open).setVisibility(Notification.VISIBILITY_PRIVATE).build();
        try{manager.notify(code,n);}catch(SecurityException ignored){}
    }
    static void enable(Context c,String secret){
        MainActivity.prefs(c).edit().putString("digest",secret).apply();
        c.getSystemService(JobScheduler.class).schedule(new JobInfo.Builder(JOB,new ComponentName(c,Notices.class))
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(15*60000L).setPersisted(true).build());
    }
    static void stop(Context c){
        c.getSystemService(JobScheduler.class).cancel(JOB);
        SharedPreferences db=MainActivity.prefs(c);
        NotificationManager manager=c.getSystemService(NotificationManager.class);
        for(String id:db.getString("seenNotices","").split(","))if(!id.isEmpty())manager.cancel(completionCode(id));
        manager.cancel(122);
        db.edit().remove("digest").remove("lastNotice").remove("seenNotices").apply();
    }
    private static int completionCode(String id){return id.hashCode()|Integer.MIN_VALUE;}
    static synchronized void display(Context c,String id,String type){
        SharedPreferences db=MainActivity.prefs(c);
        if(!id.matches("[a-f0-9]{24}"))return;
        String seen=db.getString("seenNotices",db.getString("lastNotice",""));
        if((","+seen+",").contains(","+id+","))return;
        String body;
        switch(type){
            case "completion":body="A chore was marked done without a photo. Tap to review.";break;
            case "photo":body="A chore photo needs review.";break;
            case "test":body="A test result is ready.";break;
            case "unlock":body="App access unlocked.";break;
            case "install":body="A new app was installed.";break;
            default:return;
        }
        // Keep each completion actionable even if the same action also unlocks an app.
        boolean completion="completion".equals(type);
        send(c,"DoneFirst",body,null,completion?completionCode(id):122,completion?id:null);
        String recent=seen.isEmpty()?id:id+","+seen;
        // Match the 80-event inbox. IDs contain 24 hex characters separated by commas.
        if(recent.length()>80*25-1)recent=recent.substring(0,80*25-1);
        db.edit().putString("seenNotices",recent).apply();
    }
    @Override public boolean onStartJob(JobParameters p){
        new Thread(()->{
            SharedPreferences db=MainActivity.prefs(this);
            String token=db.getString("digest","");
            HttpsURLConnection conn=null;
            try{
                if(token.isEmpty())return;
                conn=(HttpsURLConnection)new URL(WifiEntry.origin(this)+"/api/notices").openConnection();
            WifiEntry.attach(this,conn);
                conn.setInstanceFollowRedirects(false);conn.setConnectTimeout(5000);conn.setReadTimeout(5000);
                conn.setRequestProperty("Content-Type","application/json");conn.setRequestProperty("Authorization","Bearer "+token);
                conn.setDoOutput(true);
                try(OutputStream os=conn.getOutputStream()){os.write("{}".getBytes(StandardCharsets.UTF_8));}
                if(!token.equals(db.getString("digest","")))return;
                if(conn.getResponseCode()==401){stop(this);return;}
                if(conn.getResponseCode()!=200)return;
                try(BufferedReader in=new BufferedReader(new InputStreamReader(conn.getInputStream(),StandardCharsets.UTF_8))){
                    JSONObject result=new JSONObject(in.readLine());
                    if(!token.equals(db.getString("digest","")))return;
                    JSONArray items=result.optJSONArray("items");
                    if(items==null)display(this,result.optString("id"),result.optString("type"));
                    else for(int i=items.length()-1;i>=0;i--){
                        JSONObject item=items.getJSONObject(i);
                        display(this,item.optString("id"),item.optString("type"));
                    }
                }
            }catch(Exception ignored){}finally{if(conn!=null)conn.disconnect();jobFinished(p,false);}
        }).start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters p){return false;}
}
