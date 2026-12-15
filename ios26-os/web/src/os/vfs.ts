import type { DataProtectionClass, VfsNode } from './types';

const VFS_STORAGE_KEY = 'ios26_apfs_vfs_v1';

function normalizePath(p: string): string {
  const cleaned = p.replace(/\\/g, '/').replace(/\/+/g, '/').trim();
  if (!cleaned || cleaned === '/') return '/';
  return cleaned.endsWith('/') ? cleaned.slice(0, -1) : cleaned;
}

function makeNode(
  path: string,
  type: 'dir' | 'file',
  content?: string,
  owner: 'root' | 'mobile' = 'mobile',
  protectionClass: DataProtectionClass = 'NSFileProtectionCompleteUntilFirstUserAuthentication',
): VfsNode {
  const norm = normalizePath(path);
  const name = norm === '/' ? '/' : norm.split('/').pop() || '/';
  return {
    path: norm,
    name,
    type,
    content,
    size: type === 'file' ? new Blob([content ?? '']).size : 64,
    owner,
    permissions: type === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--',
    protectionClass,
    modifiedAt: Date.now(),
  };
}

const DEFAULT_VFS: VfsNode[] = [
  makeNode('/', 'dir', undefined, 'root', 'NSFileProtectionNone'),
  makeNode('/System', 'dir', undefined, 'root', 'NSFileProtectionNone'),
  makeNode('/System/Library', 'dir', undefined, 'root', 'NSFileProtectionNone'),
  makeNode(
    '/System/Library/CoreServices/SystemVersion.plist',
    'file',
    `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0">
<dict>
  <key>ProductName</key><string>iPhone OS</string>
  <key>ProductVersion</key><string>26.2</string>
  <key>ProductBuildVersion</key><string>23C54</string>
  <key>DesignLanguage</key><string>Liquid Glass</string>
  <key>Kernel</key><string>Darwin 26.2.0 XNU-11417.60.12 ARM64_T8140</string>
</dict>
</plist>`,
    'root',
    'NSFileProtectionNone',
  ),
  makeNode('/System/Library/CoreServices', 'dir', undefined, 'root', 'NSFileProtectionNone'),
  makeNode('/Applications', 'dir', undefined, 'root', 'NSFileProtectionNone'),
  makeNode('/private', 'dir', undefined, 'root', 'NSFileProtectionNone'),
  makeNode('/private/var', 'dir', undefined, 'root', 'NSFileProtectionNone'),
  makeNode('/private/var/log', 'dir', undefined, 'root', 'NSFileProtectionNone'),
  makeNode(
    '/private/var/log/system.log',
    'file',
    `[0.000] iBoot-11881.61.2: Secure Boot chain verified (Apple Root CA)
[0.084] XNU-11417.60.12: Mach microkernel + BSD POSIX + IOKit initialized
[0.142] SecureEnclave: AES-256-GCM File Data Protection keys unwrapped
[0.219] launchd[1]: Bootstrapping system daemons (backboardd, SpringBoard, securityd, neurald)
[0.310] neurald[42]: On-Device AFM (~3B, 2-bit QAT, KV-cache sharing) loaded on Neural Engine
[0.395] pccd[48]: Private Cloud Compute stateless attestation endpoint ready
[0.440] SpringBoard[18]: Liquid Glass real-time optical compositor active at 120Hz ProMotion`,
    'root',
    'NSFileProtectionNone',
  ),
  makeNode('/var', 'dir', undefined, 'root', 'NSFileProtectionNone'),
  makeNode('/var/mobile', 'dir', undefined, 'mobile'),
  makeNode('/var/mobile/Documents', 'dir', undefined, 'mobile', 'NSFileProtectionComplete'),
  makeNode('/var/mobile/Documents/Notes', 'dir', undefined, 'mobile', 'NSFileProtectionComplete'),
  makeNode(
    '/var/mobile/Documents/Notes/iOS26-Liquid-Glass-Spec.txt',
    'file',
    `iOS 26 Liquid Glass Design Notes
--------------------------------
- Real-time optical refraction & specular top-rim lighting
- Clear, Dark, Default, and Tinted icon modes
- Dynamic Island Live Activities + adaptive Lock Screen clock
- Avoid glass-on-glass clutter: keep reading surfaces crisp and legible.`,
    'mobile',
    'NSFileProtectionComplete',
  ),
  makeNode(
    '/var/mobile/Documents/Notes/Apple-Whitepapers-Summary.txt',
    'file',
    `Apple White Papers & OSS References
-----------------------------------
1. Apple Platform Security Guide (Secure Boot, Secure Enclave, APFS Data Protection, Seatbelt Sandbox)
2. Private Cloud Compute (Stateless Apple Silicon nodes, E2E encryption, verifiable transparency)
3. Apple Intelligence Foundation Models (~3B on-device AFM + PT-MoE server model)
4. github.com/apple-oss-distributions (xnu, launchd, Libc, dyld)`,
    'mobile',
    'NSFileProtectionComplete',
  ),
  makeNode('/var/mobile/Documents/Whitepapers', 'dir', undefined, 'mobile', 'NSFileProtectionComplete'),
  makeNode(
    '/var/mobile/Documents/Whitepapers/PlatformSecurity.md',
    'file',
    `# Apple Platform Security (Summary)
- Hardware Root of Trust: Immutable Boot ROM verifies LLB -> iBoot -> XNU kernelcache.
- Secure Enclave: Dedicated coprocessor isolating biometric templates and per-file AES keys.
- Seatbelt MAC: Every app runs inside an isolated container with signed entitlements.`,
    'mobile',
    'NSFileProtectionComplete',
  ),
  makeNode(
    '/var/mobile/Documents/Whitepapers/PrivateCloudCompute.md',
    'file',
    `# Private Cloud Compute (PCC)
- Hardened iOS-derived server OS on custom Apple silicon.
- Zero persistent user data storage; stateless request execution.
- Cryptographic transparency log allows independent security researchers to verify every server build.`,
    'mobile',
    'NSFileProtectionComplete',
  ),
  makeNode('/var/mobile/Media', 'dir', undefined, 'mobile'),
  makeNode('/var/mobile/Media/DCIM', 'dir', undefined, 'mobile', 'NSFileProtectionCompleteUnlessOpen'),
  makeNode('/var/mobile/Library', 'dir', undefined, 'mobile'),
  makeNode('/var/mobile/Library/Preferences', 'dir', undefined, 'mobile'),
];

class ApfsVirtualFileSystem {
  private nodes: Map<string, VfsNode> = new Map();

  constructor() {
    this.load();
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(VFS_STORAGE_KEY);
      if (raw) {
        const list = JSON.parse(raw) as VfsNode[];
        list.forEach((n) => this.nodes.set(n.path, n));
        return;
      }
    } catch {
      // Fallback to default
    }
    DEFAULT_VFS.forEach((n) => this.nodes.set(n.path, n));
    this.save();
  }

  private save(): void {
    try {
      localStorage.setItem(VFS_STORAGE_KEY, JSON.stringify(Array.from(this.nodes.values())));
    } catch {
      // Storage quota fallback
    }
  }

  listDir(dirPath: string): VfsNode[] {
    const norm = normalizePath(dirPath);
    const prefix = norm === '/' ? '/' : `${norm}/`;
    const results: VfsNode[] = [];

    for (const node of this.nodes.values()) {
      if (node.path === norm) continue;
      if (!node.path.startsWith(prefix)) continue;
      const remainder = node.path.slice(prefix.length);
      if (!remainder.includes('/')) {
        results.push(node);
      }
    }

    return results.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }

  stat(path: string): VfsNode | undefined {
    return this.nodes.get(normalizePath(path));
  }

  readFile(path: string): string | null {
    const node = this.stat(path);
    if (!node || node.type !== 'file') return null;
    return node.content ?? '';
  }

  writeFile(
    path: string,
    content: string,
    protectionClass: DataProtectionClass = 'NSFileProtectionComplete',
  ): VfsNode {
    const norm = normalizePath(path);
    const parent = norm.slice(0, norm.lastIndexOf('/')) || '/';
    if (!this.nodes.has(parent)) {
      this.mkdir(parent);
    }
    const existing = this.nodes.get(norm);
    const node: VfsNode = existing
      ? {
          ...existing,
          type: 'file',
          content,
          size: new Blob([content]).size,
          modifiedAt: Date.now(),
        }
      : makeNode(norm, 'file', content, 'mobile', protectionClass);

    this.nodes.set(norm, node);
    this.save();
    return node;
  }

  mkdir(path: string): VfsNode {
    const norm = normalizePath(path);
    const parts = norm.split('/').filter(Boolean);
    let current = '';
    for (const part of parts) {
      current += `/${part}`;
      if (!this.nodes.has(current)) {
        this.nodes.set(current, makeNode(current, 'dir', undefined, 'mobile'));
      }
    }
    this.save();
    return this.nodes.get(norm)!;
  }

  remove(path: string): boolean {
    const norm = normalizePath(path);
    if (norm === '/' || norm === '/System') return false;
    const prefix = `${norm}/`;
    let removed = false;
    for (const key of Array.from(this.nodes.keys())) {
      if (key === norm || key.startsWith(prefix)) {
        this.nodes.delete(key);
        removed = true;
      }
    }
    if (removed) this.save();
    return removed;
  }

  search(query: string): VfsNode[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return Array.from(this.nodes.values()).filter(
      (n) =>
        n.name.toLowerCase().includes(q) ||
        n.path.toLowerCase().includes(q) ||
        (n.content && n.content.toLowerCase().includes(q)),
    );
  }

  stats(): { totalFiles: number; totalDirs: number; totalBytes: number } {
    let totalFiles = 0;
    let totalDirs = 0;
    let totalBytes = 0;
    for (const n of this.nodes.values()) {
      if (n.type === 'dir') totalDirs++;
      else {
        totalFiles++;
        totalBytes += n.size;
      }
    }
    return { totalFiles, totalDirs, totalBytes };
  }
}

export const vfs = new ApfsVirtualFileSystem();
