package family.daykey.app;
import android.app.Activity;
import android.app.admin.DevicePolicyManager;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import java.util.ArrayList;

/** System-owned setup only. Never starts provisioning or requests a reset. */
public final class ProvisionMode extends Activity {
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        setResult(RESULT_CANCELED);
        if(Build.VERSION.SDK_INT>=31 && DevicePolicyManager.ACTION_GET_PROVISIONING_MODE.equals(getIntent().getAction())){
            ArrayList<Integer> allowed=getIntent().getIntegerArrayListExtra(DevicePolicyManager.EXTRA_PROVISIONING_ALLOWED_PROVISIONING_MODES);
            if(allowed!=null&&allowed.contains(DevicePolicyManager.PROVISIONING_MODE_FULLY_MANAGED_DEVICE)){
                Intent result=new Intent();
                result.putExtra(DevicePolicyManager.EXTRA_PROVISIONING_MODE,DevicePolicyManager.PROVISIONING_MODE_FULLY_MANAGED_DEVICE);
                setResult(RESULT_OK,result);
            }
        }
        finish();
    }
}
