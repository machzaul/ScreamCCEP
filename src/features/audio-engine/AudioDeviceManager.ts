import type { AudioDeviceInfo, PermissionStatus } from '../../types/scream';

/**
 * Manages browser MediaDevices enumeration, permission checks, and hot-swap events.
 * Never assumes device labels are populated prior to getUserMedia() permission.
 */
export class AudioDeviceManager {
  static isSupported(): boolean {
    return (
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices) &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof navigator.mediaDevices.enumerateDevices === 'function'
    );
  }

  static async getPermissionStatus(): Promise<PermissionStatus> {
    if (!this.isSupported()) return 'unsupported';
    try {
      if (navigator.permissions && typeof navigator.permissions.query === 'function') {
        const result = await navigator.permissions.query({
          name: 'microphone' as PermissionName,
        });
        if (result.state === 'granted' || result.state === 'denied' || result.state === 'prompt') {
          return result.state;
        }
      }
    } catch {
      // Safari/Firefox may not support querying 'microphone' permission
    }
    return 'prompt';
  }

  static async enumerateAudioInputs(): Promise<AudioDeviceInfo[]> {
    if (!this.isSupported()) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === 'audioinput')
      .map((d, index) => ({
        deviceId: d.deviceId,
        label: d.label || `Audio Input ${index + 1} (Grant permission for name)`,
        groupId: d.groupId,
      }));
  }

  static subscribeDeviceChange(callback: () => void): () => void {
    if (!this.isSupported() || !navigator.mediaDevices.addEventListener) {
      return () => {};
    }
    navigator.mediaDevices.addEventListener('devicechange', callback);
    return () => {
      navigator.mediaDevices.removeEventListener('devicechange', callback);
    };
  }
}
