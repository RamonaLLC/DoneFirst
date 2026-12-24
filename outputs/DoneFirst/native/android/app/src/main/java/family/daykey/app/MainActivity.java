package family.daykey.app;

import android.app.*;
import android.app.role.RoleManager;
import android.os.Build;
import android.app.admin.DevicePolicyManager;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.webkit.*;
import android.widget.Toast;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private WebView page;
    private ValueCallback<Uri[]> result;
    private boolean preview;
    private void openNotification(Intent intent){
        String notice=intent.getStringExtra("notice");
        if(!preview&&notice!=null&&notice.matches("[a-f0-9]{24}")){
            page.evaluateJavascript("window.openDoneFirstNotice && window.openDoneFirstNotice('"+notice+"')",null);
            intent.removeExtra("notice");
        }
        String id=intent.getStringExtra("rule");
        if(!preview&&id!=null&&id.matches("[a-f0-9]{24}")){
            page.evaluateJavascript("window.openDoneFirstLimit && window.openDoneFirstLimit('"+id+"')",null);
            intent.removeExtra("rule");
        }
    }
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);openNotification(intent);}
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("daykey",MODE_PRIVATE); }
    static boolean owner(Context c) {
        return c.getSystemService(DevicePolicyManager.class).isDeviceOwnerApp(c.getPackageName());
    }
    @Override protected void onCreate(Bundle bundle) {
        super.onCreate(bundle);
        boolean wifi=WifiEntry.enabled(this);
        preview="family.daykey.preview".equals(getPackageName())||(wifi&&getIntent().getBooleanExtra("sample",false));
        if(!wifi&&!preview&&WifiEntry.origin(this).endsWith(".invalid")){
            new AlertDialog.Builder(this).setTitle("DoneFirst test build").setMessage("The production service has not been configured. This build cannot connect to live family data.").setPositiveButton("Close",(d,w)->finish()).setCancelable(false).show();return;
        }
        if(wifi&&!preview&&!WifiEntry.valid(WifiEntry.ticket(this))){
            startActivity(new Intent(this,WifiEntry.class));finish();return;
        }
        page=new WebView(this);
        page.setOnApplyWindowInsetsListener((v,w)->{
            v.setPadding(w.getSystemWindowInsetLeft(),w.getSystemWindowInsetTop(),w.getSystemWindowInsetRight(),w.getSystemWindowInsetBottom());
            return w.consumeSystemWindowInsets();
        });
        setContentView(page);
        page.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        WebSettings s=page.getSettings();
        s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        String url=preview?"file:///android_asset/index.html":WifiEntry.origin(MainActivity.this)+"/";
        page.setWebViewClient(new WebViewClient(){
            @Override public void onReceivedError(WebView view,WebResourceRequest request,WebResourceError error){
                if(!request.isForMainFrame()||isFinishing()||preview)return;
                if(wifi){showLinkError();return;}
                if(!"family.daykey.usbbeta".equals(getPackageName()))return;
                new AlertDialog.Builder(MainActivity.this).setTitle("Connect to your test PC")
                    .setMessage("Connect the USB cable, then run Start Android Beta on your PC. Keep that window open during your test.")
                    .setPositiveButton("Retry",(dialog,which)->view.loadUrl(url))
                    .setNegativeButton("Close",(dialog,which)->finish()).show();
            }
            @Override public void onReceivedHttpError(WebView view,WebResourceRequest request,WebResourceResponse response){
                if(wifi&&!preview&&request.isForMainFrame()&&response.getStatusCode()==403)showLinkError();
            }
            @Override public void onPageFinished(WebView view,String address){if(url.equals(address))openNotification(getIntent());}
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r) {
                String target=r.getUrl().toString();
                if(url.equals(target))return false;
                if(r.isForMainFrame()&&r.hasGesture()&&url.equals(v.getUrl()))openParentLink(target);
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r) {
                String address=r.getUrl().toString();
                if(address.equals(url)||address.startsWith("blob:")||address.startsWith("data:")||
                    (!preview&&address.startsWith(WifiEntry.origin(MainActivity.this)+"/api/")))return null;
                return new WebResourceResponse("text/plain","utf-8",null);
            }
        });
        page.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onShowFileChooser(WebView web,ValueCallback<Uri[]> callback,FileChooserParams params) {
                if(result!=null)result.onReceiveValue(null);
                result=callback;
                Intent choose=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
                try {startActivityForResult(choose,8);}
                catch(ActivityNotFoundException e){result.onReceiveValue(null);result=null;}
                return true;
            }
        });
        if(!preview)page.addJavascriptInterface(new Bridge(),"DoneFirstAndroid");
        if(wifi&&!preview){
            CookieManager cookies=CookieManager.getInstance();cookies.setAcceptCookie(true);
            cookies.setCookie(url,"__Host-dfw="+WifiEntry.ticket(this)+"; Secure; HttpOnly; SameSite=Strict; Path=/",saved->{
                if(!isFinishing()&&!isDestroyed()){if(saved)page.loadUrl(url,java.util.Collections.singletonMap("X-DoneFirst-Link",WifiEntry.ticket(this)));else showLinkError();}
            });
        }else page.loadUrl(url);
    }
    // Only these two user-initiated actions may leave the DoneFirst WebView.
    private void openParentLink(String target){
        final String play="https://play.google.com/store/apps/details?id=";
        final String draft="mailto:revenantservicesinc@gmail.com?subject=";
        String origin=WifiEntry.origin(this);
        if(!preview&&(target.equals(origin+"/privacy")||target.equals(origin+"/terms")||target.equals(origin+"/parent-consent")||target.equals(origin+"/delete-account"))){
            try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(target)));}catch(ActivityNotFoundException e){toast("Open the DoneFirst website in your browser.");}
        }else if(target.startsWith(play)){
            String pkg=target.substring(play.length());
            if(!pkg.matches("[A-Za-z]\\w*(?:\\.\\w+)+"))return;
            Uri listing=Uri.parse(play+pkg);
            try{
                startActivity(new Intent(Intent.ACTION_VIEW,listing).setPackage("com.android.vending"));
            }catch(ActivityNotFoundException|SecurityException unavailable){
                try{startActivity(new Intent(Intent.ACTION_VIEW,listing));}
                catch(ActivityNotFoundException|SecurityException e){toast("No Google Play app or browser is available.");}
            }
        }else if(target.startsWith(draft)){
            String[] fields=target.substring(draft.length()).split("&",-1);
            if(fields.length!=2||!fields[1].startsWith("body=")||target.contains("#"))return;
            String subject=Uri.decode(fields[0]),body=Uri.decode(fields[1].substring(5));
            if(!subject.matches("DoneFirst suggestion - [A-Za-z ]{1,40}")||body.trim().isEmpty()||body.length()>1500)return;
            Uri email=Uri.parse(draft+Uri.encode(subject)+"&body="+Uri.encode(body));
            Intent intent=new Intent(Intent.ACTION_SENDTO,email)
                .putExtra(Intent.EXTRA_SUBJECT,subject).putExtra(Intent.EXTRA_TEXT,body);
            try{startActivity(intent);}
            catch(ActivityNotFoundException|SecurityException e){toast("No email app available. Copy your suggestion and use webmail.");}
        }
    }
    private void showLinkError(){
        if(isFinishing()||isDestroyed())return;
        new AlertDialog.Builder(this).setTitle("Check your Wi-Fi connection")
            .setMessage("Keep Start DoneFirst Wi-Fi open on your PC. If the address changed or the link expired, enter a new phone code.")
            .setPositiveButton("Back to setup",(d,i)->{
                startActivity(new Intent(this,WifiEntry.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP));finish();
            }).setNegativeButton("Close",(d,i)->finish()).show();
    }
    @Override protected void onActivityResult(int code,int status,Intent data) {
        super.onActivityResult(code,status,data);
        if(code==8&&result!=null){
            Uri photo=status==RESULT_OK&&data!=null?data.getData():null;
            String type=photo==null?null:getContentResolver().getType(photo);
            result.onReceiveValue(photo!=null&&"content".equals(photo.getScheme())&&type!=null&&type.startsWith("image/")?new Uri[]{photo}:null);
            result=null;
        }
    }
    private void toast(String msg){Toast.makeText(this,msg,Toast.LENGTH_LONG).show();}
    private void monitor(){
        if(!owner(this)||!Monitor.visible(this)){Monitor.pauseControls(this);toast("Visible DoneFirst notifications are required before family controls can run.");return;}
        startForegroundService(new Intent(this,Monitor.class));
    }
    class Bridge {
        @JavascriptInterface public void send(String raw) {
            runOnUiThread(()->{
                if(preview||!(WifiEntry.origin(MainActivity.this)+"/").equals(page.getUrl()))return;
                try{
                    JSONObject m=new JSONObject(raw);
                    SharedPreferences db=prefs(MainActivity.this);
                    switch(m.getString("action")){
                        case "alerts":
                            if(Build.VERSION.SDK_INT>=33)requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},26);
                            else toast("Check DoneFirst notifications in Android Settings.");
                            break;
                        case "calls":
                            RoleManager role=getSystemService(RoleManager.class);
                            if(!owner(MainActivity.this)||!db.getBoolean("active",false)||!Monitor.visible(MainActivity.this)){toast("Set up visible managed app controls first.");break;}
                            if(!role.isRoleAvailable(RoleManager.ROLE_CALL_REDIRECTION)){toast("Call redirection unavailable on this device.");break;}
                            if(role.isRoleHeld(RoleManager.ROLE_CALL_REDIRECTION)){toast("Outgoing call filtering is enabled.");break;}
                            new AlertDialog.Builder(MainActivity.this).setTitle("Filter outgoing calls?")
                                .setMessage("While a rule is active, only emergency calls, short codes and your trusted contacts will be allowed on supported cellular calls. The number is checked on this phone and never uploaded. Incoming calls and SMS are unaffected.")
                                .setNegativeButton("Cancel",null).setPositiveButton("Continue",(d,w)->startActivityForResult(role.createRequestRoleIntent(RoleManager.ROLE_CALL_REDIRECTION),28)).show();
                            break;
                        case "digest":
                            Notices.enable(MainActivity.this,m.getString("secret"));break;
                        case "notice":
                            Notices.display(MainActivity.this,m.getString("id"),m.getString("type"));break;
                        case "signout":
                            Notices.stop(MainActivity.this);break;
                        case "connect":
                            Notices.stop(MainActivity.this);
                            String token=m.getString("secret"),device=m.getString("device");
                            if(!token.matches("[a-f0-9]{64}"))return;
                            boolean same=device.equals(db.getString("device",""));
                            if(!same){stopService(new Intent(MainActivity.this,Monitor.class));if(!Monitor.release(MainActivity.this)){toast("Resolve the previous device’s restrictions before linking again.");return;}}
                            db.edit().putString("secret",token).putString("device",device).apply();
                            if(same&&owner(MainActivity.this)&&db.getBoolean("active",false))monitor();
                            break;
                        case "setup":
                            if(!owner(MainActivity.this)){toast("Device owner provisioning is required on this Android device.");return;}
                            new AlertDialog.Builder(MainActivity.this).setTitle("Enable family controls?")
                                .setMessage("Only a parent or legal guardian may enable this child’s controls. DoneFirst shares eligible app names and package IDs with your private family account. If a parent sets usage limits, it reads and shares daily minutes for those apps. It can suspend eligible apps while rules are due. DoneFirst displays a persistent notification while monitoring; it never hides monitoring or reads messages. It does not suspend phone, emergency or system navigation apps.")
                                .setNegativeButton("Cancel",null)
                                .setPositiveButton("Agree and enable",(d,w)->{
                                    if(!Monitor.visible(MainActivity.this)){
                                        if(Build.VERSION.SDK_INT>=33&&!getSystemService(NotificationManager.class).areNotificationsEnabled())requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},26);
                                        else startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));
                                        toast("Enable notifications, then verify as the parent again to turn on controls.");return;
                                    }
                                    db.edit().putBoolean("active",true).apply();monitor();
                                    startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));
                                }).show();
                            break;
                        case "release":
                            stopService(new Intent(MainActivity.this,Monitor.class));
                            if(!Monitor.release(MainActivity.this))toast("Some app restrictions could not be removed. Ask the parent to review the managed device.");break;
                    }
                }catch(Exception e){toast("Could not apply device configuration.");}
            });
        }
    }
}
