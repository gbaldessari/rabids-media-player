use std::{
    net::{Ipv6Addr, SocketAddr, TcpStream},
    time::Duration,
};

use windows::{
    core::HSTRING,
    Win32::{
        System::{
            Console::FreeConsole,
            Registry::{RegGetValueW, HKEY_CURRENT_USER, RRF_RT_REG_DWORD},
        },
        UI::WindowsAndMessaging::{MessageBoxW, MB_ICONINFORMATION, MB_OK},
    },
};

fn dev_build() -> bool {
    cfg!(dev)
}

fn dev_port() -> Option<u16> {
    let rest = include_str!("../tauri.conf.json")
        .split("\"devUrl\"")
        .nth(1)?;
    let host = rest.split("://").nth(1)?;
    let digits: String = host
        .split(':')
        .nth(1)?
        .chars()
        .take_while(|c| c.is_ascii_digit())
        .collect();
    digits.parse().ok()
}

fn dev_server_up() -> bool {
    let Some(port) = dev_port() else {
        return false;
    };
    // Vite on Windows often binds localhost as ::1 only. 127.0.0.1 is refused then.
    [
        SocketAddr::from((Ipv6Addr::LOCALHOST, port)),
        SocketAddr::from(([127, 0, 0, 1], port)),
    ]
    .into_iter()
    .any(|addr| TcpStream::connect_timeout(&addr, Duration::from_millis(400)).is_ok())
}

/// Pointer size from Settings > Accessibility > Mouse pointer. Windows only writes it once the size changes.
#[tauri::command]
pub fn cursor_size() -> u32 {
    let mut value = 0u32;
    let mut size = std::mem::size_of::<u32>() as u32;
    let status = unsafe {
        RegGetValueW(
            HKEY_CURRENT_USER,
            &HSTRING::from(r"Control Panel\Cursors"),
            &HSTRING::from("CursorBaseSize"),
            RRF_RT_REG_DWORD,
            None,
            Some((&mut value as *mut u32).cast()),
            Some(&mut size),
        )
    };
    if status.0 == 0 && value > 0 {
        value
    } else {
        32
    }
}

/// Development copy started without Vite. Close the empty console and tell the user.
pub fn leave_unserved_dev() -> bool {
    if !dev_build() || dev_server_up() {
        return false;
    }
    unsafe {
        let _ = FreeConsole();
        let _ = MessageBoxW(
            None,
            &HSTRING::from("Esta copia es de desarrollo y necesita el servidor local."),
            &HSTRING::from("R.A.B.I.D.S Media Player"),
            MB_OK | MB_ICONINFORMATION,
        );
    }
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dev_url_port_is_the_one_in_the_config() {
        assert_eq!(dev_port(), Some(1432));
    }
}
