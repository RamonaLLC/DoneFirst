package family.daykey.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.InputType;
import android.view.*;
import android.widget.*;
import android.webkit.CookieManager;
import java.net.URL;
import javax.net.ssl.HttpsURLConnection;
import java.io.*;
import java.nio.charset.StandardCharsets;

/** Only the separately signed, PC-specific LAN flavor exposes this launcher. */
public final class WifiEntry extends Activity {
    private EditText address,code;
    private Button link;
    private TextView info;
    static boolean enabled(Context c){return "family.daykey.wifi".equals(c.getPackageName());}
    static SharedPreferences store(Context c){return c.getSharedPreferences("wifiPair",Context.MODE_PRIVATE);}
    static String ticket(Context c){return store(c).getString("ticket","");}
    static boolean valid(String s){
        return s.matches("[0-9]{13}\\.[0-9a-f]{32}\\.[0-9a-f]{64}")&&Long.parseLong(s.substring(0,13))>System.currentTimeMillis();
    }
    static String origin(Context c){
        return enabled(c)?"https://"+store(c).getString("address","")+":4324":c.getString(R.string.origin);
    }
    static void attach(Context c,HttpsURLConnection conn){
        if(enabled(c))conn.setRequestProperty("X-DoneFirst-Link",ticket(c));
    }
    private int dp(int n){return (int)(n*getResources().getDisplayMetrics().density+.5f);}
    private GradientDrawable box(String color,int radius){
        GradientDrawable bg=new GradientDrawable();bg.setColor(Color.parseColor(color));bg.setCornerRadius(dp(radius));return bg;
    }
    private void place(LinearLayout body,View v,int top,int height){
        LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,height<0?-2:dp(height));
        p.topMargin=dp(top);body.addView(v,p);
    }
    private TextView text(LinearLayout body,String message,int size,boolean bold,int margin){
        TextView t=new TextView(this);t.setText(message);t.setTextSize(size);t.setTextColor(Color.parseColor(bold?"#123C36":"#4B645F"));
        t.setLineSpacing(dp(2),1);if(bold)t.setTypeface(Typeface.DEFAULT,Typeface.BOLD);
        place(body,t,margin,-1);return t;
    }
    private EditText input(LinearLayout panel,String label,String hint,boolean number){
        text(panel,label,14,true,16);EditText field=new EditText(this);
        field.setHint(hint);field.setTextSize(17);field.setSingleLine(true);field.setPadding(dp(14),0,dp(14),0);
        field.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);field.setContentDescription(label);
        field.setInputType(number?InputType.TYPE_CLASS_NUMBER|InputType.TYPE_NUMBER_VARIATION_PASSWORD:InputType.TYPE_CLASS_PHONE);
        if(!number)field.setKeyListener(android.text.method.DigitsKeyListener.getInstance("0123456789."));
        field.setFilters(new android.text.InputFilter[]{new android.text.InputFilter.LengthFilter(number?8:15)});
        GradientDrawable style=box("#FFFFFF",12);style.setStroke(dp(1),Color.parseColor("#C6DAD2"));field.setBackground(style);
        field.setTextColor(Color.parseColor("#193F3B"));place(panel,field,6,52);return field;
    }
    private Button button(LinearLayout body,String label,boolean primary){
        Button b=new Button(this);b.setText(label);b.setAllCaps(false);b.setTextSize(16);
        b.setTextColor(Color.parseColor(primary?"#FFFFFF":"#08674E"));b.setBackground(box(primary?"#007D61":"#E0F2EA",14));
        b.setTypeface(Typeface.DEFAULT,Typeface.BOLD);b.setElevation(0);place(body,b,14,52);return b;
    }
    private static boolean local(String ip){
        if(!ip.matches("(10\\.|192\\.168\\.|172\\.(1[6-9]|2[0-9]|3[01])\\.).*"))return false;
        String[] parts=ip.split("\\.",-1);if(parts.length!=4)return false;
        for(String part:parts)if(!part.matches("0|[1-9][0-9]{0,2}")||Integer.parseInt(part)>255)return false;
        return true;
    }
    private void open(boolean sample){
        Intent show=new Intent(this,MainActivity.class).putExtra("sample",sample);
        startActivity(show);
    }
    private void pair(){
        String ip=address.getText().toString().trim(),pin=code.getText().toString();
        if(!local(ip)){address.setError("Enter the private address shown on your PC.");return;}
        if(!pin.matches("[0-9]{8}")){code.setError("Enter the 8-digit code from your PC.");return;}
        link.setEnabled(false);link.setText("Linking…");info.setText("Checking the connection to your PC…");
        new Thread(()->{
            HttpsURLConnection conn=null;
            try{
                conn=(HttpsURLConnection)new URL("https://"+ip+":4324/pair").openConnection();
                conn.setConnectTimeout(7000);conn.setReadTimeout(8000);conn.setInstanceFollowRedirects(false);
                conn.setRequestMethod("POST");conn.setDoOutput(true);conn.setFixedLengthStreamingMode(8);
                conn.setRequestProperty("Content-Type","application/json");
                try(OutputStream out=conn.getOutputStream()){out.write(pin.getBytes(StandardCharsets.US_ASCII));}
                int status=conn.getResponseCode();
                if(status!=200){showError(status==429?"Wait a minute before trying again.":"Press Enter on the PC for a new link code.");return;}
                String token;
                try(BufferedReader in=new BufferedReader(new InputStreamReader(conn.getInputStream(),StandardCharsets.US_ASCII))){token=in.readLine();}
                if(token==null||!valid(token)){showError("Check the date and time on both devices.");return;}
                if(!store(this).edit().putString("address",ip).putString("ticket",token).commit()){
                    showError("Could not save this link. Request a new code.");return;
                }
                runOnUiThread(()->{
                    if(isFinishing()||isDestroyed())return;
                    code.setText("");recreate();open(false);
                });
            }catch(javax.net.ssl.SSLException e){showError("This PC could not be verified. Use its matching APK and check the clock.");}
            catch(Exception e){showError("Check the address, open the PC launcher and connect both devices to the same home network.");}
            finally{if(conn!=null)conn.disconnect();}
        }).start();
    }
    private void showError(String msg){
        runOnUiThread(()->{if(isFinishing()||isDestroyed())return;
            info.setText(msg);link.setText("Link this phone");link.setEnabled(true);});
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        if(!enabled(this)){finish();return;}
        ScrollView scroll=new ScrollView(this);scroll.setBackgroundColor(Color.parseColor("#F3F8F6"));scroll.setFillViewport(true);
        scroll.setOnApplyWindowInsetsListener((v,w)->{v.setPadding(w.getSystemWindowInsetLeft(),w.getSystemWindowInsetTop(),w.getSystemWindowInsetRight(),w.getSystemWindowInsetBottom());return w.consumeSystemWindowInsets();});
        LinearLayout body=new LinearLayout(this);body.setOrientation(LinearLayout.VERTICAL);body.setPadding(dp(22),dp(24),dp(22),dp(30));
        scroll.addView(body,new ScrollView.LayoutParams(-1,-2));setContentView(scroll);
        TextView brand=text(body,"DoneFirst",23,true,0);brand.setGravity(Gravity.CENTER_VERTICAL);
        brand.setCompoundDrawablesWithIntrinsicBounds(0,0,0,0);
        android.graphics.drawable.Drawable mark=getDrawable(R.drawable.key);mark.setBounds(0,0,dp(42),dp(42));brand.setCompoundDrawables(mark,null,null,null);brand.setCompoundDrawablePadding(dp(9));
        String last=store(this).getString("address","");
        boolean connected=local(last)&&valid(ticket(this));
        text(body,connected?"Welcome back":"Link your Android",29,true,24);
        if(connected){
            text(body,"Your family dashboard is on "+last+". Keep the PC launcher open while using DoneFirst.",16,false,9);
            button(body,"Open DoneFirst",true).setOnClickListener(v->open(false));
        }else text(body,"Open Start DoneFirst Wi-Fi on your PC. Use the same private network on both devices.",16,false,9);
        LinearLayout card=new LinearLayout(this);card.setOrientation(LinearLayout.VERTICAL);card.setBackground(box("#FFFFFF",20));
        card.setPadding(dp(17),dp(17),dp(17),dp(18));place(body,card,20,-1);
        text(card,connected?"Update the connection":"Connect to your PC",19,true,0);
        address=input(card,"Computer address","192.168.1.24",false);address.setText(last);
        code=input(card,"Phone link code","8 digits",true);code.setSaveEnabled(false);
        link=button(card,"Link this phone",true);link.setOnClickListener(v->pair());
        info=text(card,"Use the code shown on the PC. It expires in 10 minutes.",14,false,12);
        info.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        button(body,"Explore the offline sample",false).setOnClickListener(v->open(true));
        text(body,"Private beta · The sample family stays on this phone. Link to your PC to share chores and approvals.",14,false,12);
    }
}
