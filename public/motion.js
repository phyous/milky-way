const rad = Math.PI / 180;

export function available() {
  return typeof window !== 'undefined' && window.isSecureContext !== false &&
    Boolean(window.DeviceOrientationEvent);
}

// Call directly from the enable button so iOS retains the user gesture.
export async function start(onSample) {
  if (!available()) throw new Error('Device orientation is unavailable.');
  if (typeof onSample !== 'function') throw new TypeError('Expected an orientation callback.');
  const sensor = window.DeviceOrientationEvent;
  if (typeof sensor.requestPermission === 'function' && await sensor.requestPermission() !== 'granted') {
    throw new Error('Motion access was denied.');
  }

  return new Promise((resolve, reject) => {
    let initialPitch, lastHeading, yaw = 0;
    function stop() {
      clearTimeout(timeout);
      window.removeEventListener('deviceorientation', read);
    }
    function read({alpha, beta, gamma}) {
      if (![alpha, beta, gamma].every(Number.isFinite)) return;

      // Project the rear camera (-Z) through the W3C Z-X'-Y" rotation.
      // Portrait/landscape rotation is about that same ray and cancels out.
      const b = beta * rad, g = gamma * rad;
      const left = Math.sin(g), ahead = Math.sin(b) * Math.cos(g);
      const horizontal = Math.hypot(left, ahead);
      const down = Math.atan2(Math.cos(b) * Math.cos(g), horizontal);

      // Heading is undefined at the poles. Else unwrap around ±π, including
      // alpha's 360° seam and the Euler angle changes in landscape.
      if (horizontal > 1e-4) {
        const heading = alpha * rad + Math.atan2(left, ahead);
        if (lastHeading !== undefined) {
          const step = heading - lastHeading;
          yaw += Math.atan2(Math.sin(step), Math.cos(step));
        }
        lastHeading = heading;
      }
      if (initialPitch === undefined) {
        clearTimeout(timeout);
        initialPitch = down;
        try { onSample(0, 0); }
        catch (error) { stop(); reject(error); return; }
        resolve(stop);
      } else {
        onSample(yaw, down - initialPitch);
      }
    }
    const timeout = setTimeout(() => {
      stop();
      reject(new Error('No device orientation readings received.'));
    }, 2800);
    window.addEventListener('deviceorientation', read);
  });
}
