package family.daykey.app;

import android.app.*;
import android.app.job.*;
import android.content.*;
import java.net.URL;
import java.io.*;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

/** The periodic parent digest uses a read-only credential. The foreground inbox has every event. */
public final class Notices extends JobService {
    private static final int JOB=113;
    private static final String CH="daykey.activity";
    static void send(Context context,String title,String message,String rule,int code){
        NotificationManager manager=context.getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CH,"Family activity",NotificationManager.IMPORTANCE_HIGH));
        if(!manager.areNotificationsEnabled())return;
        Intent show=new Intent(context,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if(rule!=null)show.putExtra("rule",rule);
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
        MainActivity.prefs(c).edit().remove("digest").remove("lastNotice").apply();
    }
    static void display(Context c,String id,String type){
        SharedPreferences db=MainActivity.prefs(c);
        if(id.isEmpty()||id.equals(db.getString("lastNotice","")))return;
        String body;
        switch(type){
            case "photo":body="A chore photo needs review.";break;
            case "test":body="A test result is ready.";break;
            case "unlock":body="App access unlocked.";break;
            case "install":body="A new app was installed.";break;
            default:return;
        }
        send(c,"DoneFirst",body,null,122);
        db.edit().putString("lastNotice",id).apply();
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
                    JSONObject item=new JSONObject(in.readLine());display(this,item.optString("id"),item.optString("type"));
                }
            }catch(Exception ignored){}finally{if(conn!=null)conn.disconnect();jobFinished(p,false);}
        }).start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters p){return false;}
}
