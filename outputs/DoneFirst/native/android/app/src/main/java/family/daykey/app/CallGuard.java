package family.daykey.app;

import android.content.SharedPreferences;
import android.net.Uri;
import android.telecom.CallRedirectionService;
import android.telecom.PhoneAccountHandle;
import android.telephony.PhoneNumberUtils;
import android.telephony.TelephonyManager;
import org.json.JSONArray;

/** Local-only decisions. Never suspend the phone, inspect messages or transmit dialed numbers. */
public final class CallGuard extends CallRedirectionService {
    @Override public void onPlaceCall(Uri handle, PhoneAccountHandle account, boolean allowInteractiveResponse) {
        boolean block=false;
        try {
            SharedPreferences db=MainActivity.prefs(this);
            long age=System.currentTimeMillis()-db.getLong("last",0L);
            if(age>=0&&age<45000&&MainActivity.owner(this)&&db.getBoolean("active",false)
                    &&db.getBoolean("gateCalls",false)&&Monitor.visible(this)&&"tel".equals(handle.getScheme())){
                String raw=handle.getSchemeSpecificPart();
                String digits=PhoneNumberUtils.normalizeNumber(raw);
                JSONArray allow=new JSONArray(db.getString("exempt","[]"));
                if(allow.length()>0&&raw.matches("[+0-9 ().-]+")&&digits.matches("\\+?[0-9]{7,15}")
                        &&!getSystemService(TelephonyManager.class).isEmergencyNumber(digits)){
                    boolean exempt=false;
                    for(int i=0;i<allow.length();i++){
                        String saved=allow.getString(i);
                        if(saved.equals(digits)||PhoneNumberUtils.compare(this,digits,saved))exempt=true;
                    }
                    block=!exempt;
                }
            }
        }catch(Exception ignored){block=false;}
        if(block)cancelCall();else placeCallUnmodified();
    }
}
