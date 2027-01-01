package com.avsai.app;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public final class MainActivity extends Activity {
    private WebView webView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.rgb(9, 9, 11));
        getWindow().setNavigationBarColor(Color.rgb(9, 9, 11));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(9, 9, 11));
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setSupportMultipleWindows(false);
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri target = request.getUrl();
                Uri app = Uri.parse(BuildConfig.AVS_WEB_URL);
                if (target.getHost() != null && target.getHost().equals(app.getHost())) {
                    return false;
                }
                if ("https".equals(target.getScheme())) {
                    startActivity(new Intent(Intent.ACTION_VIEW, target));
                }
                return true;
            }

            @Override
            public void onReceivedError(
                    WebView view,
                    WebResourceRequest request,
                    WebResourceError error
            ) {
                if (request.isForMainFrame()) {
                    showMessage("AVS AI could not load. Check your connection and app URL.");
                }
            }
        });
        setContentView(webView);

        if (!BuildConfig.AVS_WEB_URL.startsWith("https://")
                || BuildConfig.AVS_WEB_URL.contains("replace-with-your-render-service")) {
            showMessage("Set AVS_WEB_URL in android/gradle.properties after deploying AVS AI.");
        } else {
            webView.loadUrl(BuildConfig.AVS_WEB_URL);
        }
    }

    private void showMessage(String message) {
        String html = "<!doctype html><meta name='viewport' content='width=device-width'>"
                + "<body style='margin:0;background:#09090b;color:#f4f4f5;"
                + "font:16px sans-serif;display:grid;place-items:center;height:100vh'>"
                + "<p style='padding:24px;text-align:center'>" + message + "</p></body>";
        webView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
