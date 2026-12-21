package family.daykey.app;

import android.app.admin.DeviceAdminReceiver;
import android.content.*;

public final class Owner extends DeviceAdminReceiver {
    @Override public void onReceive(Context context,Intent intent){
        super.onReceive(context,intent);
        if(Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())&&MainActivity.owner(context)&&
            MainActivity.prefs(context).getBoolean("active",false))
            context.startForegroundService(new Intent(context,Monitor.class));
    }
}
