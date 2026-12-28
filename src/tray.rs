#[cfg(windows)]
#[allow(clippy::upper_case_acronyms)]
mod win {
    use std::ffi::c_void;
    use std::ptr::{null, null_mut};
    use std::sync::OnceLock;

    pub type HWND = *mut c_void;
    type HINSTANCE = *mut c_void;
    type HICON = *mut c_void;
    type HMENU = *mut c_void;
    type HBRUSH = *mut c_void;
    type HCURSOR = *mut c_void;
    type WPARAM = usize;
    type LPARAM = isize;
    type LRESULT = isize;
    type BOOL = i32;

    const WM_DESTROY: u32 = 0x0002;
    const WM_COMMAND: u32 = 0x0111;
    const WM_TIMER: u32 = 0x0113;
    const WM_APP: u32 = 0x8000;
    const WM_TRAY: u32 = WM_APP + 1;
    const WM_READD_ICON: u32 = WM_APP + 2;
    static TASKBAR_CREATED: OnceLock<u32> = OnceLock::new();
    const WM_LBUTTONUP: u32 = 0x0202;
    const WM_LBUTTONDBLCLK: u32 = 0x0203;
    const WM_RBUTTONUP: u32 = 0x0205;

    const NIM_ADD: u32 = 0x00000000;
    const NIM_DELETE: u32 = 0x00000002;
    const NIF_MESSAGE: u32 = 0x00000001;
    const NIF_ICON: u32 = 0x00000002;
    const NIF_TIP: u32 = 0x00000004;

    const MF_STRING: u32 = 0x00000000;
    const MF_SEPARATOR: u32 = 0x00000800;
    const TPM_RIGHTALIGN: u32 = 0x0008;
    const TPM_BOTTOMALIGN: u32 = 0x0020;

    const ID_OPEN: usize = 1001;
    const ID_MINI: usize = 1003;
    const ID_QUIT: usize = 1002;
    const TIMER_WATCH_MIN: usize = 1;

    const SPI_GETWORKAREA: u32 = 0x0030;
    const SW_RESTORE: i32 = 9;
    const SW_MAXIMIZE: i32 = 3;
    const SWP_NOSIZE: u32 = 0x0001;
    const SWP_NOMOVE: u32 = 0x0002;
    const SWP_NOACTIVATE: u32 = 0x0010;
    const SWP_SHOWWINDOW: u32 = 0x0040;
    const HWND_TOPMOST: HWND = -1isize as HWND;
    const HWND_NOTOPMOST: HWND = -2isize as HWND;

    #[repr(C)]
    struct POINT {
        x: i32,
        y: i32,
    }

    #[repr(C)]
    struct RECT {
        left: i32,
        top: i32,
        right: i32,
        bottom: i32,
    }

    #[repr(C)]
    struct MSG {
        hwnd: HWND,
        message: u32,
        w_param: WPARAM,
        l_param: LPARAM,
        time: u32,
        pt: POINT,
        l_private: u32,
    }

    #[repr(C)]
    struct WNDCLASSW {
        style: u32,
        lpfn_wnd_proc: unsafe extern "system" fn(HWND, u32, WPARAM, LPARAM) -> LRESULT,
        cb_cls_extra: i32,
        cb_wnd_extra: i32,
        h_instance: HINSTANCE,
        h_icon: HICON,
        h_cursor: HCURSOR,
        hbr_background: HBRUSH,
        lpsz_menu_name: *const u16,
        lpsz_class_name: *const u16,
    }

    #[repr(C)]
    struct NOTIFYICONDATAW {
        cb_size: u32,
        h_wnd: HWND,
        u_id: u32,
        u_flags: u32,
        u_callback_message: u32,
        h_icon: HICON,
        sz_tip: [u16; 128],
        dw_state: u32,
        dw_state_mask: u32,
        sz_info: [u16; 256],
        u_version: u32,
        sz_info_title: [u16; 64],
        dw_info_flags: u32,
        guid_item: [u8; 16],
        h_balloon_icon: HICON,
    }

    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn GetModuleHandleW(lp_module_name: *const u16) -> HINSTANCE;
    }

    #[link(name = "user32")]
    unsafe extern "system" {
        fn RegisterClassW(lp_wnd_class: *const WNDCLASSW) -> u16;
        fn CreateWindowExW(
            dw_ex_style: u32,
            lp_class_name: *const u16,
            lp_window_name: *const u16,
            dw_style: u32,
            x: i32,
            y: i32,
            n_width: i32,
            n_height: i32,
            h_wnd_parent: HWND,
            h_menu: HMENU,
            h_instance: HINSTANCE,
            lp_param: *mut c_void,
        ) -> HWND;
        fn DefWindowProcW(hwnd: HWND, msg: u32, w: WPARAM, l: LPARAM) -> LRESULT;
        fn GetMessageW(lp_msg: *mut MSG, hwnd: HWND, min: u32, max: u32) -> i32;
        fn TranslateMessage(lp_msg: *const MSG) -> i32;
        fn DispatchMessageW(lp_msg: *const MSG) -> LRESULT;
        fn PostQuitMessage(exit_code: i32);
        fn DestroyWindow(hwnd: HWND) -> i32;
        fn LoadIconW(h_instance: HINSTANCE, lp_icon_name: *const u16) -> HICON;
        fn RegisterWindowMessageW(name: *const u16) -> u32;
        fn PostMessageW(hwnd: HWND, msg: u32, w: WPARAM, l: LPARAM) -> BOOL;
        fn CreatePopupMenu() -> HMENU;
        fn AppendMenuW(h_menu: HMENU, u_flags: u32, u_id: usize, lp_new_item: *const u16) -> i32;
        fn TrackPopupMenu(
            h_menu: HMENU,
            u_flags: u32,
            x: i32,
            y: i32,
            n_reserved: i32,
            h_wnd: HWND,
            prc_rect: *const c_void,
        ) -> i32;
        fn DestroyMenu(h_menu: HMENU) -> i32;
        fn GetCursorPos(lp_point: *mut POINT) -> i32;
        fn SetForegroundWindow(hwnd: HWND) -> i32;
        fn EnumWindows(
            lp_enum_func: unsafe extern "system" fn(HWND, LPARAM) -> BOOL,
            l_param: LPARAM,
        ) -> BOOL;
        fn IsWindowVisible(hwnd: HWND) -> BOOL;
        fn IsIconic(hwnd: HWND) -> BOOL;
        fn IsZoomed(hwnd: HWND) -> BOOL;
        fn GetWindowTextW(hwnd: HWND, lp_string: *mut u16, n_max_count: i32) -> i32;
        fn GetClassNameW(hwnd: HWND, lp_class_name: *mut u16, n_max_count: i32) -> i32;
        fn ShowWindow(hwnd: HWND, n_cmd_show: i32) -> BOOL;
        fn SetWindowPos(
            hwnd: HWND,
            hwnd_insert_after: HWND,
            x: i32,
            y: i32,
            cx: i32,
            cy: i32,
            u_flags: u32,
        ) -> BOOL;
        fn SystemParametersInfoW(
            ui_action: u32,
            ui_param: u32,
            pv_param: *mut c_void,
            f_win_ini: u32,
        ) -> BOOL;
        fn SetTimer(
            hwnd: HWND,
            n_id_event: usize,
            u_elapse: u32,
            lp_timer_func: *const c_void,
        ) -> usize;
        fn KillTimer(hwnd: HWND, u_id_event: usize) -> BOOL;
    }

    #[link(name = "shell32")]
    unsafe extern "system" {
        fn Shell_NotifyIconW(dw_message: u32, lp_data: *mut NOTIFYICONDATAW) -> i32;
    }

    fn wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    unsafe extern "system" fn enum_find_nightshift(hwnd: HWND, l_param: LPARAM) -> BOOL {
        unsafe {
            if IsWindowVisible(hwnd) == 0 && IsIconic(hwnd) == 0 {
                return 1;
            }
            let mut cls = [0u16; 64];
            let clen = GetClassNameW(hwnd, cls.as_mut_ptr(), cls.len() as i32);
            if clen > 0 {
                let cname = String::from_utf16_lossy(&cls[..clen as usize]);
                if cname == "NightshiftTrayWnd" {
                    return 1;
                }
            }
            let mut buf = [0u16; 256];
            let len = GetWindowTextW(hwnd, buf.as_mut_ptr(), buf.len() as i32);
            if len > 0 {
                let title = String::from_utf16_lossy(&buf[..len as usize]);
                if title == "Nightshift · Research clubroom" && clen > 0 &&
                    String::from_utf16_lossy(&cls[..clen as usize]).starts_with("Chrome_WidgetWin_") {
                    let out = l_param as *mut HWND;
                    *out = hwnd;
                    return 0;
                }
            }
            1
        }
    }

    pub fn find_nightshift_window() -> Option<HWND> {
        let mut found: HWND = null_mut();
        unsafe {
            EnumWindows(enum_find_nightshift, (&mut found as *mut HWND) as LPARAM);
        }
        if found.is_null() { None } else { Some(found) }
    }

    pub fn dock_mini() -> bool {
        let Some(hwnd) = find_nightshift_window() else {
            return false;
        };
        unsafe {
            let mut wa = RECT {
                left: 0,
                top: 0,
                right: 1280,
                bottom: 720,
            };
            SystemParametersInfoW(SPI_GETWORKAREA, 0, (&mut wa as *mut RECT) as *mut c_void, 0);
            let avail_w = (wa.right - wa.left).max(320);
            let avail_h = (wa.bottom - wa.top).max(220);
            let w = 430.min(avail_w - 16);
            let h = 285.min(avail_h - 16);
            let x = wa.right - w - 12;
            let y = wa.bottom - h - 12;
            ShowWindow(hwnd, SW_RESTORE);
            if SetWindowPos(hwnd, HWND_TOPMOST, x, y, w, h, SWP_SHOWWINDOW)==0 {return false;}
        }
        true
    }

    pub fn restore_full() -> bool {
        let Some(hwnd) = find_nightshift_window() else {
            return false;
        };
        unsafe {
            if SetWindowPos(
                hwnd,
                HWND_NOTOPMOST,
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_SHOWWINDOW,
            )==0 {return false;}
            ShowWindow(hwnd, SW_MAXIMIZE);
            SetForegroundWindow(hwnd);
        }
        true
    }

    type OpenFn = fn(&str);
    static CTX: OnceLock<(String, OpenFn)> = OnceLock::new();

    unsafe extern "system" fn wnd_proc(
        hwnd: HWND,
        msg: u32,
        w: WPARAM,
        l: LPARAM,
    ) -> LRESULT {
        unsafe {
            if msg != 0 && TASKBAR_CREATED.get() == Some(&msg) {
                PostMessageW(hwnd, WM_READD_ICON, 0, 0);
                return 0;
            }
            match msg {
                WM_TIMER => {
                    if w == TIMER_WATCH_MIN
                        && let Some(target) = find_nightshift_window()
                        && IsZoomed(target) != 0
                    {
                        // When maximized again, drop always-on-top so it behaves like a normal window.
                        SetWindowPos(
                            target,
                            HWND_NOTOPMOST,
                            0,
                            0,
                            0,
                            0,
                            SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
                        );
                    }
                    0
                }
                WM_TRAY => {
                    let event = (l as u32) & 0xffff;
                    if event == 0x405 { // NIN_BALLOONUSERCLICK
                        *super::CLICKED.lock().unwrap()=super::LAST.lock().unwrap().clone();
                    }
                    if event == WM_LBUTTONUP || event == WM_LBUTTONDBLCLK || event == 0x405 {
                        if !restore_full()
                            && let Some((u, f)) = CTX.get()
                        {
                            f(u);
                        }
                        return 0;
                    }
                    if event == WM_RBUTTONUP {
                        let menu = CreatePopupMenu();
                        if !menu.is_null() {
                            let open_lbl = wide("Open Nightshift (Full)");
                            let mini_lbl = wide("Mini Corner Mode");
                            let quit_lbl = wide("Quit Nightshift");
                            AppendMenuW(menu, MF_STRING, ID_OPEN, open_lbl.as_ptr());
                            AppendMenuW(menu, MF_STRING, ID_MINI, mini_lbl.as_ptr());
                            AppendMenuW(menu, MF_SEPARATOR, 0, null());
                            AppendMenuW(menu, MF_STRING, ID_QUIT, quit_lbl.as_ptr());
                            let mut pt = POINT { x: 0, y: 0 };
                            GetCursorPos(&mut pt);
                            SetForegroundWindow(hwnd);
                            TrackPopupMenu(
                                menu,
                                TPM_RIGHTALIGN | TPM_BOTTOMALIGN,
                                pt.x,
                                pt.y,
                                0,
                                hwnd,
                                null(),
                            );
                            DestroyMenu(menu);
                        }
                        return 0;
                    }
                    0
                }
                WM_COMMAND => {
                    let id = w & 0xffff;
                    if id == ID_OPEN {
                        if !restore_full()
                            && let Some((u, f)) = CTX.get()
                        {
                            f(u);
                        }
                    } else if id == ID_MINI {
                        if !dock_mini()
                            && let Some((u, f)) = CTX.get()
                        {
                            f(u);
                            std::thread::spawn(|| {
                                for _ in 0..20 {
                                    std::thread::sleep(std::time::Duration::from_millis(150));
                                    if dock_mini() {
                                        break;
                                    }
                                }
                            });
                        }
                    } else if id == ID_QUIT {
                        DestroyWindow(hwnd);
                    }
                    0
                }
                WM_DESTROY => {
                    KillTimer(hwnd, TIMER_WATCH_MIN);
                    PostQuitMessage(0);
                    0
                }
                _ => DefWindowProcW(hwnd, msg, w, l),
            }
        }
    }

    static WINDOW: std::sync::atomic::AtomicUsize = std::sync::atomic::AtomicUsize::new(0);
    pub fn balloon(title:&str, text:&str) {
        let hwnd=WINDOW.load(std::sync::atomic::Ordering::Acquire) as HWND;
        if hwnd.is_null() {return}
        unsafe {
            let mut n:NOTIFYICONDATAW=std::mem::zeroed();
            n.cb_size=std::mem::size_of::<NOTIFYICONDATAW>() as u32;
            n.h_wnd=hwnd;n.u_id=1;
            n.u_flags=0x10; // NIF_INFO
            n.dw_info_flags=1;
            for (out,c) in n.sz_info_title.iter_mut().take(63).zip(title.encode_utf16()){*out=c}
            for (out,c) in n.sz_info.iter_mut().take(255).zip(text.encode_utf16()){*out=c}
            Shell_NotifyIconW(1,&mut n);
        }
    }

    pub fn run_tray(url: String, open_fn: fn(&str)) {
        let _ = CTX.set((url, open_fn));
        unsafe {
            let hinst = GetModuleHandleW(null());
            let cls_name = wide("NightshiftTrayWnd");
            let wc = WNDCLASSW {
                style: 0,
                lpfn_wnd_proc: wnd_proc,
                cb_cls_extra: 0,
                cb_wnd_extra: 0,
                h_instance: hinst,
                h_icon: null_mut(),
                h_cursor: null_mut(),
                hbr_background: null_mut(),
                lpsz_menu_name: null(),
                lpsz_class_name: cls_name.as_ptr(),
            };
            RegisterClassW(&wc);
            let hwnd = CreateWindowExW(
                0,
                cls_name.as_ptr(),
                cls_name.as_ptr(),
                0,
                0,
                0,
                0,
                0,
                null_mut(),
                null_mut(),
                hinst,
                null_mut(),
            );
            if hwnd.is_null() {
                return;
            }
            // MAKEINTRESOURCEW(1) matches add_icon(1, ...) in build.rs.
            // MAKEINTRESOURCEW(1) is an integer resource ID, not a reference.
            let mut icon = LoadIconW(hinst, std::ptr::without_provenance(1));
            if icon.is_null() {
                icon = LoadIconW(null_mut(), 32512usize as *const u16);
            }
            let mut tip = [0u16; 128];
            for (slot, ch) in tip
                .iter_mut()
                .zip("Nightshift · Research & Coding Clubroom".encode_utf16())
            {
                *slot = ch;
            }
            let mut nid = NOTIFYICONDATAW {
                cb_size: std::mem::size_of::<NOTIFYICONDATAW>() as u32,
                h_wnd: hwnd,
                u_id: 1,
                u_flags: NIF_MESSAGE | NIF_ICON | NIF_TIP,
                u_callback_message: WM_TRAY,
                h_icon: icon,
                sz_tip: tip,
                dw_state: 0,
                dw_state_mask: 0,
                sz_info: [0; 256],
                u_version: 0,
                sz_info_title: [0; 64],
                dw_info_flags: 0,
                guid_item: [0; 16],
                h_balloon_icon: null_mut(),
            };
            let _ = TASKBAR_CREATED.set(RegisterWindowMessageW(wide("TaskbarCreated").as_ptr()));
            let mut registered = Shell_NotifyIconW(NIM_ADD, &mut nid) != 0;
            let mut retry = std::time::Instant::now();
            WINDOW.store(hwnd as usize,std::sync::atomic::Ordering::Release);
            SetTimer(hwnd, TIMER_WATCH_MIN, 200, null());

            let mut msg = MSG {
                hwnd: null_mut(),
                message: 0,
                w_param: 0,
                l_param: 0,
                time: 0,
                pt: POINT { x: 0, y: 0 },
                l_private: 0,
            };
            while GetMessageW(&mut msg, null_mut(), 0, 0) > 0 {
                if msg.message == WM_READD_ICON {
                    registered = false;
                    retry = std::time::Instant::now();
                }
                if !registered && std::time::Instant::now() >= retry {
                    registered = Shell_NotifyIconW(NIM_ADD, &mut nid) != 0;
                    retry = std::time::Instant::now() + std::time::Duration::from_secs(3);
                }
                TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }
            Shell_NotifyIconW(NIM_DELETE, &mut nid);
        }
    }
}

#[cfg(windows)]
pub use win::{dock_mini, restore_full, run_tray};

static LAST: std::sync::Mutex<serde_json::Value> = std::sync::Mutex::new(serde_json::Value::Null);
static CLICKED: std::sync::Mutex<serde_json::Value> = std::sync::Mutex::new(serde_json::Value::Null);
pub fn notify(title:&str, text:&str, target:serde_json::Value) {
    *LAST.lock().unwrap()=target;
    #[cfg(windows)]
    win::balloon(title,text);
}
pub fn take_alert()->serde_json::Value { CLICKED.lock().unwrap().take() }

#[cfg(not(windows))]
pub fn dock_mini() -> bool {
    false
}

#[cfg(not(windows))]
pub fn restore_full() -> bool {
    false
}

#[cfg(not(windows))]
pub fn run_tray(_url: String, _open_fn: fn(&str)) {
    loop {
        std::thread::park();
    }
}
