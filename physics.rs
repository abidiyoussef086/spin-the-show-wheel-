#![no_std]
#![allow(clippy::missing_safety_doc)]

#[panic_handler]
fn panic(_info: &core::panic::PanicInfo) -> ! {
    loop {}
}

const FRICTION:       f32 = 0.97;
const TWO_PI:         f32 = 6.283_185_3;
const STOP_THRESHOLD: f32 = 0.002;

#[no_mangle]
pub extern "C" fn apply_friction(velocity: f32) -> f32 {
    velocity * FRICTION
}

#[no_mangle]
pub extern "C" fn should_stop(velocity: f32) -> i32 {
    (velocity.abs() < STOP_THRESHOLD) as i32
}

#[no_mangle]
pub extern "C" fn pick_winner(angle: f32, num_shows: i32) -> i32 {
    let ns  = num_shows as f32;
    let raw = (ns - (angle / TWO_PI) * ns).floor() as i32;
    ((raw % num_shows) + num_shows) % num_shows
}

#[no_mangle]
pub extern "C" fn normalize_angle(angle: f32) -> f32 {
    let a = angle % TWO_PI;
    if a < 0.0 { a + TWO_PI } else { a }
}

#[no_mangle]
pub extern "C" fn clamp_velocity(velocity: f32, max: f32) -> f32 {
    if velocity > max {
        max
    } else if velocity < -max {
        -max
    } else {
        velocity
    }
}