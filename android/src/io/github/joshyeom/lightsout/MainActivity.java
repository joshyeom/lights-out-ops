package io.github.joshyeom.lightsout;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Rect;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/** 게임 화면을 담는 WebView 하나. 파일은 모두 APK의 assets/www에서 꺼낸다. */
public final class MainActivity extends Activity {
    private static final String HOST = "game.lightsout.invalid";
    private static final Map<String, String> MIME = new HashMap<>();

    static {
        MIME.put("html", "text/html");
        MIME.put("js", "text/javascript");
        MIME.put("css", "text/css");
        MIME.put("json", "application/json");
        MIME.put("txt", "text/plain");
        MIME.put("woff2", "font/woff2");
        MIME.put("png", "image/png");
        MIME.put("svg", "image/svg+xml");
        MIME.put("ogg", "audio/ogg");
        MIME.put("mp3", "audio/mpeg");
        MIME.put("m4a", "audio/mp4");
        MIME.put("wav", "audio/wav");
    }

    private WebView web;
    private boolean loaded;
    private String insets = "0,0,0,0";

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window window = getWindow();
        window.setDecorFitsSystemWindows(false);
        WindowManager.LayoutParams lp = window.getAttributes();
        lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        window.setAttributes(lp);

        WebView.setWebContentsDebuggingEnabled(Config.DEBUG);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setHapticFeedbackEnabled(false);
        web.setLongClickable(true);
        web.setOnLongClickListener(v -> true);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);

        web.addJavascriptInterface(new Bridge(), "LightsOut");
        web.setWebViewClient(new Client());
        web.setOnApplyWindowInsetsListener((v, in) -> {
            Insets c = in.getInsets(WindowInsets.Type.displayCutout());
            float d = getResources().getDisplayMetrics().density;
            insets = String.format(Locale.US, "%.1f,%.1f,%.1f,%.1f", c.left / d, c.top / d, c.right / d, c.bottom / d);
            call("insets(" + insets + ")");
            return WindowInsets.CONSUMED;
        });
        // 화면 가장자리에서 시작한 스틱 조작을 뒤로 가기 제스처로 처리하지 않게 한다.
        web.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) ->
                v.setSystemGestureExclusionRects(Collections.singletonList(new Rect(0, 0, r - l, b - t))));
        setContentView(web);
        hideBars();

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, () -> call("back()"));
        }
        web.loadUrl("https://" + HOST + "/index.html" + (Config.DEBUG ? "?debug=1" : ""));
    }

    private void hideBars() {
        WindowInsetsController c = getWindow().getInsetsController();
        if (c == null) return;
        c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsets.Type.systemBars());
    }

    private void call(String js) {
        if (web != null && loaded) web.evaluateJavascript("window.__app&&window.__app." + js, null);
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) hideBars();
    }

    /** 안드로이드 12 이하에서 쓴다. 13부터는 위에서 등록한 콜백이 받는다. */
    @Override
    public void onBackPressed() {
        call("back()");
    }

    @Override
    protected void onPause() {
        call("hide()");
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        hideBars();
        call("show()");
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        web = null;
        super.onDestroy();
    }

    private final class Bridge {
        @JavascriptInterface
        public void ready() {
            runOnUiThread(() -> {
                loaded = true;
                call("insets(" + insets + ")");
            });
        }

        @JavascriptInterface
        public void keepAwake(boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }

        @JavascriptInterface
        public void exit() {
            runOnUiThread(MainActivity.this::finish);
        }
    }

    private final class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            String path = req.getUrl().getPath();
            if (!HOST.equals(req.getUrl().getHost()) || path == null || path.contains("..")) return missing();
            if (path.equals("/")) path = "/index.html";
            String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
            String mime = MIME.get(ext);
            if (mime == null) return missing();
            try {
                boolean text = mime.startsWith("text/") || mime.endsWith("json") || mime.endsWith("xml");
                return new WebResourceResponse(mime, text ? "utf-8" : null, 200, "OK",
                        Collections.singletonMap("Cache-Control", "no-store"), getAssets().open("www" + path));
            } catch (IOException e) {
                return missing();
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            return true;
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            loaded = false;
            recreate();
            return true;
        }

        private WebResourceResponse missing() {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
    }
}
