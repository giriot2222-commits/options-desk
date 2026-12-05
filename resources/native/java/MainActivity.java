package com.optionsdesk.app;

import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(KeepAlivePlugin.class);
        super.onCreate(savedInstanceState);
    }

    /** Keep the web view's JavaScript timers running while the app is in the background / screen is off. */
    private void keepJsRunning() {
        try {
            WebView w = getBridge().getWebView();
            if (w != null) {
                w.resumeTimers();
                w.dispatchWindowVisibilityChanged(View.VISIBLE);
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onPause() {
        super.onPause();
        keepJsRunning();
        new Handler(Looper.getMainLooper()).postDelayed(this::keepJsRunning, 300);
    }

    @Override
    public void onStop() {
        super.onStop();
        keepJsRunning();
        new Handler(Looper.getMainLooper()).postDelayed(this::keepJsRunning, 500);
    }
}
