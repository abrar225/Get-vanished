// Page-world half of the Meet integration: when Meet asks for the camera, give it
// the processed video instead.
(() => {
  const MCM = globalThis.__MCM;
  const proto = globalThis.MediaDevices?.prototype;
  if (!proto?.getUserMedia || MCM.hooked) return;
  MCM.hooked = true;

  const tracker = new MCM.RemoteTracker();
  const studio = new MCM.Studio(tracker);
  MCM.studio = studio;

  const getUserMedia = proto.getUserMedia;
  proto.getUserMedia = async function (constraints) {
    const stream = await getUserMedia.call(this, constraints);
    const video = constraints?.video;
    if (!video || video.mandatory) return stream; // audio only, or legacy screen capture
    try {
      return studio.process(stream);
    } catch (error) {
      console.warn('[Main Character Mode]', error);
      return stream; // never break the camera
    }
  };

  // MediaStream.clone() would bypass the per-track clone() the pipeline relies on.
  const cloneStream = MediaStream.prototype.clone;
  MediaStream.prototype.clone = function () {
    const tracks = this.getTracks();
    const ours = tracks.some((t) => Object.prototype.hasOwnProperty.call(t, 'clone'));
    return ours ? new MediaStream(tracks.map((t) => t.clone())) : cloneStream.call(this);
  };

  // Press Meet's own Leave button. The icon name works in every interface language.
  const leaveCall = () => {
    const button = document.querySelector('button[aria-label*="Leave call" i]')
      || [...document.querySelectorAll('button i, button span')].find((n) => n.textContent.trim() === 'call_end')?.closest('button');
    button?.click();
    return !!button;
  };

  const menu = MCM.ui.mount(studio, { openPractice: () => tracker.openPractice(), leaveCall });
  MCM.ui.installHotkeys(studio, { toggleMenu: () => menu.toggle() });
})();
