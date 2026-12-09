import { useEffect, useMemo, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Copy, Maximize2, Minimize2, RotateCw } from 'lucide-react';
import { playBrassClick, playPageFlip } from '../utils/soundFx';

type StudyTrack = 'RHCSA' | 'CompTIA' | 'AWS' | 'Azure' | 'PowerShell';

interface FlashCard {
  track: StudyTrack;
  prompt: string;
  answer: string;
  command?: string;
}

const CARDS: FlashCard[] = [
  // RHCSA (RHEL 10 / EX200)
  {
    track: 'RHCSA',
    prompt: 'Restore default SELinux contexts recursively on /var/www/html',
    answer: 'Resets file SELinux labels to match policy defaults.',
    command: 'restorecon -Rv /var/www/html',
  },
  {
    track: 'RHCSA',
    prompt: 'Allow HTTP port 8080/tcp permanently in firewalld and apply immediately',
    answer: 'Add permanent rule then reload firewalld.',
    command: 'firewall-cmd --permanent --add-port=8080/tcp && firewall-cmd --reload',
  },
  {
    track: 'RHCSA',
    prompt: 'Extend an XFS logical volume by +2G and grow its filesystem in one step',
    answer: 'The -r flag resizes the underlying XFS/ext4 filesystem automatically.',
    command: 'lvextend -r -L +2G /dev/vg0/lv_data',
  },
  {
    track: 'RHCSA',
    prompt: 'Label /srv/web for Apache httpd in SELinux policy and apply it',
    answer: 'Register fcontext with semanage, then apply with restorecon.',
    command: 'semanage fcontext -a -t httpd_sys_content_t "/srv/web(/.*)?" && restorecon -Rv /srv/web',
  },
  {
    track: 'RHCSA',
    prompt: 'Set default systemd target to multi-user (non-graphical) and verify',
    answer: 'Changes boot target persistently without rebooting.',
    command: 'systemctl set-default multi-user.target && systemctl get-default',
  },
  {
    track: 'RHCSA',
    prompt: 'Create a rootless Podman systemd quadlet / container with port 8080->80',
    answer: 'Run detached container mapping host 8080 to container 80.',
    command: 'podman run -d --name web -p 8080:80 registry.access.redhat.com/ubi9/httpd-24',
  },
  {
    track: 'RHCSA',
    prompt: 'Check the last 25 journal logs for sshd without paging',
    answer: 'Use journalctl -u with -n and --no-pager.',
    command: 'journalctl -u sshd -n 25 --no-pager',
  },
  {
    track: 'RHCSA',
    prompt: 'Configure a static IPv4 address using nmcli on connection ens160',
    answer: 'Modify ipv4.addresses and ipv4.method manual, then bring connection up.',
    command: 'nmcli con mod ens160 ipv4.addresses 192.168.1.50/24 ipv4.method manual && nmcli con up ens160',
  },

  // CompTIA (Security+ / Network+ / A+)
  {
    track: 'CompTIA',
    prompt: 'Difference between Authentication, Authorization, and Accounting (AAA)?',
    answer: 'Authentication verifies identity; Authorization grants permissions; Accounting logs actions & usage.',
  },
  {
    track: 'CompTIA',
    prompt: 'Standard ports for SSH, DNS, HTTPS, LDAPS, SMB, and RDP?',
    answer: 'SSH 22 · DNS 53 · HTTPS 443 · SMB 445 · LDAPS 636 · RDP 3389.',
  },
  {
    track: 'CompTIA',
    prompt: 'What prevents replay attacks in Kerberos & TLS handshakes?',
    answer: 'Timestamps (Kerberos 5-min skew window) and cryptographic nonces (TLS).',
  },
  {
    track: 'CompTIA',
    prompt: 'Zero Trust core principle vs perimeter security?',
    answer: 'Never trust, always verify — continuous per-request authentication, least privilege, and microsegmentation.',
  },
  {
    track: 'CompTIA',
    prompt: 'Difference between Symmetric (AES) and Asymmetric (RSA/ECC) encryption?',
    answer: 'Symmetric uses one shared key (fast bulk data); Asymmetric uses public/private key pairs (key exchange & signatures).',
  },

  // AWS
  {
    track: 'AWS',
    prompt: 'Difference between AWS Security Groups and Network ACLs (NACLs)?',
    answer: 'Security Groups are stateful (allow rules only, instance-level); NACLs are stateless (allow + deny rules, subnet-level).',
  },
  {
    track: 'AWS',
    prompt: 'Which S3 storage class auto-moves objects between access tiers with no retrieval fees?',
    answer: 'S3 Intelligent-Tiering automatically optimizes cost when access patterns change.',
  },
  {
    track: 'AWS',
    prompt: 'How do EC2 instances securely access S3 without hardcoded credentials?',
    answer: 'Attach an IAM Role (Instance Profile) with least-privilege S3 permissions — temporary STS credentials auto-rotate.',
  },
  {
    track: 'AWS',
    prompt: 'VPC Gateway Endpoint vs Interface Endpoint (PrivateLink)?',
    answer: 'Gateway Endpoints (free, route-table based) support S3 & DynamoDB; Interface Endpoints use ENIs for most other AWS services.',
  },

  // Azure
  {
    track: 'Azure',
    prompt: 'Difference between Azure RBAC and Azure Policy?',
    answer: 'RBAC controls WHO can perform actions on resources; Azure Policy enforces WHAT resource properties/configurations are allowed.',
  },
  {
    track: 'Azure',
    prompt: 'What is an Azure Managed Identity (System vs User-Assigned)?',
    answer: 'Eliminates stored secrets; System-Assigned shares the resource lifecycle, while User-Assigned is standalone and reusable across resources.',
  },
  {
    track: 'Azure',
    prompt: 'How do you connect two Azure VNets with low latency over Microsoft backbone?',
    answer: 'VNet Peering (non-transitive by default; supports Gateway Transit for hub-and-spoke).',
  },

  // PowerShell
  {
    track: 'PowerShell',
    prompt: 'Find all processes using over 200 MB Working Set sorted descending',
    answer: 'Filter with Where-Object and sort by WorkingSet64.',
    command: 'Get-Process | Where-Object { $_.WorkingSet64 -gt 200MB } | Sort-Object WorkingSet64 -Descending',
  },
  {
    track: 'PowerShell',
    prompt: 'Check which process is listening on TCP port 8086',
    answer: 'Query Get-NetTCPConnection and resolve OwningProcess.',
    command: 'Get-NetTCPConnection -LocalPort 8086 -State Listen | Select-Object LocalPort, OwningProcess',
  },
  {
    track: 'PowerShell',
    prompt: 'Anchor a PowerShell script working directory safely in PS 5.1 & 7+',
    answer: 'Use Split-Path on MyInvocation with PSScriptRoot fallback.',
    command: '$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path; Set-Location $ScriptDir',
  },
];

const TRACKS: ('ALL' | StudyTrack)[] = ['ALL', 'RHCSA', 'CompTIA', 'AWS', 'Azure', 'PowerShell'];

interface StudyCardWidgetProps {
  onCopy: (text: string, label: string) => void;
}

export function StudyCardWidget({ onCopy }: StudyCardWidgetProps) {
  const [track, setTrack] = useState<'ALL' | StudyTrack>('ALL');
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [shrunk, setShrunk] = useState<boolean>(() => {
    try {
      return localStorage.getItem('strata.pc.fcShrunk') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('strata.pc.fcShrunk', String(shrunk));
    } catch {
      // ignore
    }
  }, [shrunk]);

  const filtered = useMemo(
    () => (track === 'ALL' ? CARDS : CARDS.filter((c) => c.track === track)),
    [track]
  );

  const safeIdx = idx % Math.max(1, filtered.length);
  const card = filtered[safeIdx] ?? CARDS[0];

  const step = (delta: number) => {
    playPageFlip();
    setFlipped(false);
    setIdx((prev) => (prev + delta + filtered.length) % filtered.length);
  };

  return (
    <div className={`pc-flashcard ${shrunk ? 'shrunk' : ''}`} aria-label="Study Flashcards">
      <div className="pc-fc-head">
        <span className={`pc-fc-track ${card.track.toLowerCase()}`}>
          <BookOpen size={11} /> {card.track} · {safeIdx + 1}/{filtered.length}
        </span>
        <div className="pc-fc-nav">
          <button type="button" className="pc-fc-btn" onClick={() => step(-1)} aria-label="Previous card">
            <ChevronLeft size={12} />
          </button>
          <button type="button" className="pc-fc-btn" onClick={() => step(1)} aria-label="Next card">
            <ChevronRight size={12} />
          </button>
          <button
            type="button"
            className="pc-fc-btn"
            onClick={() => {
              playBrassClick();
              setShrunk((s) => !s);
            }}
            title={shrunk ? 'Expand flashcard' : 'Shrink flashcard'}
            aria-label={shrunk ? 'Expand flashcard' : 'Shrink flashcard'}
          >
            {shrunk ? <Maximize2 size={11} /> : <Minimize2 size={11} />}
          </button>
        </div>
      </div>

      {!shrunk && (
        <div className="pc-fc-tracks" role="group" aria-label="Study tracks">
          {TRACKS.map((t) => (
            <button
              key={t}
              type="button"
              className={`pc-fc-track-chip ${track === t ? 'active' : ''}`}
              onClick={() => {
                playBrassClick();
                setTrack(t);
                setIdx(0);
                setFlipped(false);
              }}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        className="pc-fc-body"
        onClick={() => {
          playBrassClick();
          setFlipped((f) => !f);
        }}
      >
        {!flipped ? (
          <p className="pc-fc-prompt">{card.prompt}</p>
        ) : (
          <div className="pc-fc-answer-wrap">
            {card.command && <code className="pc-fc-cmd">{card.command}</code>}
            <p className="pc-fc-answer">{card.answer}</p>
          </div>
        )}
      </button>

      {!shrunk && (
        <div className="pc-fc-foot">
          <button
            type="button"
            className="pc-fc-action"
            onClick={() => {
              playBrassClick();
              setFlipped((f) => !f);
            }}
          >
            <RotateCw size={11} /> {flipped ? 'Prompt' : 'Flip Answer'}
          </button>
          {card.command && (
            <button
              type="button"
              className="pc-fc-action"
              onClick={() => {
                playBrassClick();
                onCopy(card.command!, 'command');
              }}
            >
              <Copy size={11} /> Copy Cmd
            </button>
          )}
        </div>
      )}
    </div>
  );
}
