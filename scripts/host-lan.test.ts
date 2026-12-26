import { describe, expect, it } from 'vitest';
import { detectAddresses, isLanIpv4, isTailscaleIpv4, subnetForIpv4, ufwBlocksPort } from './host-lan.mjs';

describe('host-lan helpers', () => {
  it('classifies LAN and Tailscale IPv4 addresses and derives /24 subnets', () => {
    expect(isLanIpv4('10.0.3.19')).toBe(true);
    expect(isLanIpv4('192.168.1.42')).toBe(true);
    expect(isLanIpv4('172.20.0.5')).toBe(true);
    expect(isLanIpv4('100.88.1.2')).toBe(false);
    expect(isTailscaleIpv4('100.88.1.2')).toBe(true);
    expect(isTailscaleIpv4('100.63.0.1')).toBe(false);
    expect(subnetForIpv4('10.0.3.19')).toBe('10.0.3.0/24');
  });

  it('filters virtual interfaces and separates LAN vs Tailscale', () => {
    const found = detectAddresses({
      lo: [{ address: '127.0.0.1', family: 'IPv4', internal: true }],
      docker0: [{ address: '172.17.0.1', family: 'IPv4', internal: false }],
      wlp3s0: [{ address: '10.0.3.19', family: 'IPv4', internal: false }],
      tailscale0: [{ address: '100.72.5.9', family: 'IPv4', internal: false }],
    });
    expect(found).toEqual({ lan: ['10.0.3.19'], tailscale: ['100.72.5.9'] });
  });

  it('detects when active ufw blocks the server port', () => {
    expect(ufwBlocksPort('Status: inactive', 3000)).toBe(false);
    expect(ufwBlocksPort('Status: active\nTo Action From\n22/tcp ALLOW Anywhere', 3000)).toBe(true);
    expect(ufwBlocksPort('Status: active\nTo Action From\n3000/tcp ALLOW 10.0.3.0/24', 3000)).toBe(false);
  });
});
