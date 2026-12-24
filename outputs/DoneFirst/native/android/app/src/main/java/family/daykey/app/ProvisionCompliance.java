package family.daykey.app;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.admin.DevicePolicyManager;
import android.os.Bundle;

/** Explicitly informs the adult during Android's official managed-device setup. */
public final class ProvisionCompliance extends Activity {
    @Override protected void onCreate(Bundle state){
        super.onCreate(state);
        setResult(RESULT_CANCELED);
        if(!DevicePolicyManager.ACTION_ADMIN_POLICY_COMPLIANCE.equals(getIntent().getAction())||!MainActivity.owner(this)){finish();return;}
        // No monitoring or app suspension occurs during this screen. The
        // verified parent must link a child and give separate usage disclosure
        // consent in DoneFirst after setup.
        Monitor.pauseControls(this);
        new AlertDialog.Builder(this).setTitle("DoneFirst managed child device")
            .setMessage("This is only for a parent or legal guardian setting up a device they are authorized to manage for their child. DoneFirst will not monitor or block apps until the verified parent links the child profile, accepts the in-app disclosure and enables visible notifications. Emergency calls, the default phone and system navigation remain available. Do not use this to monitor another adult.")
            .setNegativeButton("Cancel",(d,w)->finish())
            .setPositiveButton("I understand",(d,w)->{setResult(RESULT_OK);finish();})
            .setOnCancelListener(d->finish()).show();
    }
}
