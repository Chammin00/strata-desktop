/* Universal Flagship Study Suite (AWS Flagship Model)
   Replicates Car Mode ON/OFF Toggle, Official Rubric Mastery Checklist, and Instant Keyword/Command Decoder
   across all learning HTML apps & APKs WITHOUT modifying or intercepting any existing terminals or CLI inputs. */
(function () {
  if (window.__AG_FLAGSHIP_STUDY_LOADED) return;
  // Skip on native AWS flagship pages that already embed full dedicated Car Mode, Rubric, and Keyword Decoder UIs
  const pathLower = (window.location.pathname || '').toLowerCase();
  const titleLower = (document.title || '').toLowerCase();
  if (
    /saa-c03-(car-mode|exam-simulator|whitepaper-reader|keyword-decoder|matching-arena|whitepaper-matching)\.html/.test(pathLower) ||
    titleLower.includes('aws cert suite') ||
    titleLower.includes('aws saa-c03')
  ) {
    return;
  }
  window.__AG_FLAGSHIP_STUDY_LOADED = true;

  // Detect active certification / training track safely from title & URL
  function detectTrack() {
    const sig = (titleLower + ' ' + pathLower).toLowerCase();
    if (sig.includes('rhcsa') || sig.includes('rhel') || sig.includes('ex200')) return 'rhcsa';
    if (sig.includes('security+') || sig.includes('sy0-701') || sig.includes('secplus') || sig.includes('comptia')) return 'secplus';
    if (sig.includes('bash') || sig.includes('scripting') || sig.includes('powershell') || sig.includes('zerotohero')) return 'scripting';
    if (sig.includes('shelldeck') || sig.includes('command helper')) return 'shelldeck';
    return 'multicert';
  }

  const TRACK_DATA = {
    rhcsa: {
      name: 'RHCSA EX200 (RHEL 9/10)',
      rubric: [
        { id: 'EX1', domain: '1. Essential Tools & Files', items: ['Access shell prompt & redirect I/O (>, >>, 2>&1, |, tee)', 'Use grep and extended regex (grep -E) to analyze text', 'Access remote systems via SSH & key-based auth (ssh-keygen, ssh-copy-id)', 'Archive/compress/unpack files using tar (-czf, -cjf, -cJf), gzip, bzip2', 'Create hard links (ln) and symbolic links (ln -s) accurately', 'Set standard ugo/rwx permissions, special bits (SUID/SGID/Sticky), and ACLs (setfacl/getfacl)', 'Locate, read, and use man pages, info, and /usr/share/doc'] },
        { id: 'EX2', domain: '2. Simple Shell Scripts', items: ['Write executable Bash scripts with #!/usr/bin/bash and chmod +x', 'Use conditionals (if/elif/else, [[ -f/-d/-z ]]) and exit codes ($?)', 'Use for/while loops and positional parameters ($1, $@, $#)', 'Process command output safely with $() and pipe filters'] },
        { id: 'EX3', domain: '3. Operate Running Systems', items: ['Boot, reboot, and shut down cleanly; set default systemd target (multi-user vs graphical)', 'Interrupt GRUB2 boot (rd.break / init=/bin/bash) to reset root password + touch /.autorelabel', 'Manage processes, nice/renice priorities, kill/pkill signals, and tuning profiles (tuned-adm)', 'Locate and interpret system journal logs (journalctl -u, --since) & make journal persistent (/var/log/journal)', 'Preserve and transfer files securely (scp, rsync, sftp)'] },
        { id: 'EX4', domain: '4. Local Storage & LVM', items: ['List, create, and delete MBR/GPT partitions using parted or fdisk + udevadm settle', 'Create and remove Physical Volumes (pvcreate), Volume Groups (vgcreate, vgextend), and Logical Volumes (lvcreate)', 'Extend LVM Logical Volumes and online-grow XFS (xfs_growfs) or ext4 (resize2fs)', 'Configure persistent mounts by UUID/LABEL in /etc/fstab and test with mount -a && systemctl daemon-reload', 'Add and activate new swap partitions/files (mkswap, swapon, /etc/fstab)'] },
        { id: 'EX5', domain: '5. File Systems & AutoFS', items: ['Create, mount, unmount, and verify vfat, ext4, and xfs file systems', 'Mount and unmount NFS network file systems persistently', 'Configure autofs (/etc/auto.master.d/*.autofs + map file) for on-demand NFS home directories', 'Configure set-GID collaborative group directories (chmod 2770 + chgrp)'] },
        { id: 'EX6', domain: '6. Deploy, Configure & Maintain', items: ['Schedule recurring tasks with cron/crontab and systemd timers; one-time tasks with at', 'Configure DNF/YUM local/remote repositories (/etc/yum.repos.d/*.repo) and install/update packages & modules', 'Manage systemd services (enable --now, restart, status, mask)', 'Configure time synchronization with chronyc and /etc/chrony.conf'] },
        { id: 'EX7', domain: '7. Basic Networking', items: ['Configure IPv4/IPv6 static addresses, gateways, and DNS via nmcli con add/mod/up', 'Set persistent system hostname using hostnamectl set-hostname', 'Configure /etc/hosts and verify connectivity with ip a, ip r, ss -tulnp, ping, dig', 'Restrict network access using firewall-cmd (--add-service, --add-port, --permanent, --reload)'] },
        { id: 'EX8', domain: '8. Users, Groups & Sudo', items: ['Create/delete/modify local user accounts (useradd -u -G -s, usermod -aG, userdel -r)', 'Configure password aging policies (chage -M -W -I -E and /etc/login.defs)', 'Create and manage local groups (groupadd -g) and supplementary memberships', 'Configure superuser sudo access via /etc/sudoers.d/<file> and validate with visudo -cf'] },
        { id: 'EX9', domain: '9. Security & SELinux', items: ['Set enforcing/permissive SELinux modes (getenforce, setenforce 1, /etc/selinux/config)', 'Identify and restore file SELinux contexts (ls -Z, semanage fcontext -a -t, restorecon -Rv)', 'Allow non-standard service ports in SELinux (semanage port -a -t http_port_t -p tcp 82)', 'Inspect and toggle SELinux booleans permanently (getsebool -a, setsebool -P)', 'Diagnose SELinux denials via /var/log/audit/audit.log and sealert'] },
        { id: 'EX10', domain: '10. Containers (Podman)', items: ['Search, pull, inspect, and run rootless containers with podman (podman run -d --name -p -e -v ...:Z)', 'Attach persistent host storage to containers with SELinux :Z label', 'Build custom images from a Containerfile (podman build -t)', 'Run rootless containers persistently across reboots using systemd Quadlets (~/.config/containers/systemd/*.container) + loginctl enable-linger'] }
      ],
      keywords: [
        { cat: 'Boot & Recovery', trigger: 'Reset forgotten root password on RHEL without breaking SELinux', answer: 'GRUB2 edit (rd.break) -> mount -o remount,rw /sysroot -> chroot /sysroot -> passwd -> touch /.autorelabel', trap: 'Forgetting touch /.autorelabel (locks you out after reboot!)' },
        { cat: 'Storage & LVM', trigger: 'Extend an XFS logical volume safely online', answer: 'lvextend -r -L +500M /dev/vg/lv (or lvextend + xfs_growfs /mount)', trap: 'Running resize2fs on XFS (resize2fs is ext4 ONLY!)' },
        { cat: 'Storage & LVM', trigger: 'Persistent mount survives reboot without breaking boot', answer: 'Use UUID= from blkid in /etc/fstab + run systemctl daemon-reload && mount -a', trap: 'Using /dev/sdb1 device names or skipping mount -a check' },
        { cat: 'SELinux', trigger: 'Custom web directory /webdata gives 403 Forbidden under SELinux', answer: 'semanage fcontext -a -t httpd_sys_content_t "/webdata(/.*)?" && restorecon -Rv /webdata', trap: 'Using chcon alone (lost on relabel/restorecon!)' },
        { cat: 'SELinux', trigger: 'Apache httpd fails to bind to custom TCP port 82', answer: 'semanage port -a -t http_port_t -p tcp 82 && firewall-cmd --permanent --add-port=82/tcp --reload', trap: 'Opening firewall-cmd only without updating SELinux port context' },
        { cat: 'Containers', trigger: 'Rootless Podman container must auto-start on boot for user without login', answer: 'Create Quadlet ~/.config/containers/systemd/*.container + systemctl --user daemon-reload + loginctl enable-linger <user>', trap: 'Forgetting loginctl enable-linger (user services stop when logged out!)' },
        { cat: 'Containers', trigger: 'Container gets Permission Denied writing to bind-mounted host directory', answer: 'Append :Z (private) or :z (shared) to -v /host:/container:Z', trap: 'Disabling SELinux globally' },
        { cat: 'Permissions', trigger: 'New files in /shared must automatically inherit the group owner', answer: 'chmod 2770 /shared (SGID bit) + chgrp <group> /shared', trap: 'Using Sticky bit (1770) instead of SGID (2770)' },
        { cat: 'Networking', trigger: 'Configure static IPv4 address persistently on RHEL 9/10', answer: 'nmcli con mod <name> ipv4.addresses 10.0.0.5/24 ipv4.gateway ... ipv4.method manual && nmcli con up <name>', trap: 'Editing legacy ifcfg files or using ip addr add (not persistent)' },
        { cat: 'AutoFS', trigger: 'Mount remote NFS home directories automatically only on user access', answer: 'Install autofs -> /etc/auto.master.d/home.autofs + map file with * -rw,sync server:/home/& -> systemctl enable --now autofs', trap: 'Hardcoding every user in /etc/fstab' },
        { cat: 'Logging', trigger: 'Make systemd journal logs survive system reboots', answer: 'mkdir -p /var/log/journal && systemd-tmpfiles --create --prefix /var/log/journal && systemctl restart systemd-journald', trap: 'Leaving Storage=volatile in journald.conf' },
        { cat: 'Tuning', trigger: 'Apply recommended system performance profile persistently', answer: 'tuned-adm recommend -> tuned-adm profile <profile>', trap: 'Manually editing /proc sysctl values without tuned' }
      ]
    },
    secplus: {
      name: 'CompTIA Security+ (SY0-701)',
      rubric: [
        { id: 'D1', domain: 'Domain 1: General Security Concepts (12%)', items: ['1.1 Compare security control categories (Technical, Managerial, Operational, Physical) & types (Preventive, Detective, Corrective, Deterrent, Compensating)', '1.2 Summarize fundamental concepts: CIA Triad, Non-repudiation, AAA, Zero Trust (Control vs Data Plane), Gap Analysis, Physical Security (Bollards, Mantrap/Access Control Vestibule)', '1.3 Explain change management processes (approval, impact analysis, backout plan, maintenance window)', '1.4 Apply cryptographic solutions: PKI, Symmetric (AES) vs Asymmetric (RSA/ECC), Hashing (SHA-256), Digital Signatures, Salting, Key Stretching, TPM, HSM, OCSP Stapling'] },
        { id: 'D2', domain: 'Domain 2: Threats, Vulnerabilities & Mitigations (22%)', items: ['2.1 Compare threat actors (Nation-State, Hacktivist, Insider, Organized Crime, Script Kiddie) and motivations', '2.2 Explain threat vectors & attack surfaces (Phishing, Vishing, Smishing, BEC, Watering Hole, Typosquatting, Supply Chain)', '2.3 Explain vulnerability types (Zero-Day, SQLi, XSS, CSRF, Buffer Overflow, Race Condition/TOCTOU, Misconfiguration, End-of-Life)', '2.4 Analyze indicators of malicious activity (Ransomware, Trojan, Rootkit, Keylogger, Logic Bomb, Password Spraying, Credential Stuffing, Downgrade, ARP/DNS Poisoning)', '2.5 Explain mitigation techniques (Segmentation, Least Privilege, Hardening, Patching, Input Validation, Parameterized Queries, Decommissioning)'] },
        { id: 'D3', domain: 'Domain 3: Security Architecture (18%)', items: ['3.1 Compare cloud, on-prem, IaC, serverless, microservices, SDN, and container architecture security models', '3.2 Apply security principles to enterprise infrastructure (DMZ/Screened Subnet, Jump Server, Forward/Reverse Proxy, IPS/IDS, NGFW, WAF, 802.1X, NAC, Port Security)', '3.3 Compare data protection strategies (Data States: At Rest/In Transit/In Use, DLP, Classification, Tokenization, Data Masking, Sovereignty)', '3.4 Explain resilience & recovery concepts (HA, Load Balancing, Clustering, Hot/Warm/Cold Sites, RPO/RTO, 3-2-1 Backups, Immutable Snapshots, UPS/Generator)'] },
        { id: 'D4', domain: 'Domain 4: Security Operations (28%)', items: ['4.1 Apply security techniques to computing resources (Baselines, MDM/UEM, COPE/BYOD/CYOD, WPA3-SAE, RADIUS, TACACS+)', '4.2 Explain asset management lifecycle (Acquisition, Assignment, Tracking, Sanitization, Disposal/Degaussing)', '4.3 Explain vulnerability management (CVSS, CVE, Credentialed vs Non-Credentialed Scans, False Positives, Remediation Prioritization)', '4.4 Explain security alerting & monitoring (SIEM, SOAR, NetFlow, SNMPv3, Syslog, SCAP)', '4.5 Modify enterprise capabilities (IAM, SSO, SAML, OAuth 2.0, OIDC, Kerberos, PAM, RBAC/ABAC/MAC/DAC, Email Auth: SPF/DKIM/DMARC)', '4.6 Implement Identity & Access Management controls (MFA, Federation, Just-in-Time access)', '4.7 Explain automation & orchestration use cases (Playbooks, Guardrails, CI/CD security)', '4.8 Explain Incident Response process (PICERL: Preparation, Identification, Containment, Eradication, Recovery, Lessons Learned) & Digital Forensics (Chain of Custody, Order of Volatility)', '4.9 Use data sources to support investigations (Firewall logs, Proxy logs, DNS logs, Packet captures, EDR/XDR)'] },
        { id: 'D5', domain: 'Domain 5: Security Program Management & Oversight (20%)', items: ['5.1 Summarize effective security governance (Policies, Standards, Procedures, Guidelines, AUP, Board/Executive oversight)', '5.2 Explain risk management process (Risk Assessment, Qualitative vs Quantitative: SLE = AV * EF, ALE = SLE * ARO, Risk Register, Transfer/Avoid/Accept/Mitigate)', '5.3 Explain third-party vendor risk assessment (SLA, NDA, MOU, MSA, BAA, Right-to-Audit, Supply Chain due diligence)', '5.4 Summarize compliance & privacy frameworks (GDPR, PCI-DSS, HIPAA, ISO 27001, NIST CSF/RMF, SOC 2)', '5.5 Conduct audits & assessments (Internal vs External Audits, Attestation, Penetration Testing: Known/Unknown/Partially Known Environment)', '5.6 Implement security awareness practices (Phishing simulations, Insider threat reporting, Role-based training)'] }
      ],
      keywords: [
        { cat: 'Crypto & PKI', trigger: 'Verify sender identity AND integrity (Non-repudiation)', answer: 'Digital Signature (Hash encrypted with Sender PRIVATE key)', trap: 'Encrypting with Receiver Public Key (provides confidentiality only!)' },
        { cat: 'Crypto & PKI', trigger: 'Defend against Rainbow Table attacks on stored passwords', answer: 'Salting + Key Stretching (PBKDF2 / Argon2 / bcrypt)', trap: 'Plain SHA-256 without a salt' },
        { cat: 'Attacks', trigger: 'Prevent SQL Injection (SQLi) in web applications', answer: 'Parameterized Queries / Prepared Statements + Input Validation', trap: 'Client-side validation only or HTTPS (encrypts SQLi payload!)' },
        { cat: 'Attacks', trigger: 'Try 1 common password across 1,000 accounts to avoid lockouts', answer: 'Password Spraying', trap: 'Brute Force (many passwords against 1 account) or Credential Stuffing (leaked pairs)' },
        { cat: 'Email Auth', trigger: 'Verify sending IP vs Sign email header vs Enforce Reject policy', answer: 'SPF (IP allowlist) | DKIM (crypto signature) | DMARC (policy + reporting)', trap: 'Confusing SPF with DKIM' },
        { cat: 'Auth & IAM', trigger: 'Enterprise SSO (XML) vs API Authorization (JSON) vs Identity Layer', answer: 'SAML (Enterprise SSO) | OAuth 2.0 (Authorization) | OIDC (Authentication on OAuth)', trap: 'Using OAuth 2.0 alone for authentication' },
        { cat: 'Controls', trigger: 'Control that replaces a missing primary control temporarily', answer: 'Compensating Control', trap: 'Corrective Control (fixes after incident) or Detective Control' },
        { cat: 'Risk Math', trigger: 'Asset Value $100k, Exposure Factor 30%, happens twice a year (ARO 2)', answer: 'SLE = $30,000 | ALE = SLE x ARO = $60,000/yr', trap: 'Forgetting to multiply SLE by ARO' },
        { cat: 'IR & Forensics', trigger: 'Forensics Order of Volatility (collect FIRST)', answer: 'CPU Registers/Cache -> RAM (Memory) -> Network State -> Disk -> Backups', trap: 'Pulling power cord (destroys volatile RAM evidence!)' },
        { cat: 'SecOps', trigger: 'Collect/correlate logs vs Automate incident response playbooks', answer: 'SIEM (correlation & alerting) | SOAR (automated playbooks)', trap: 'Confusing SIEM with SOAR' },
        { cat: 'Network', trigger: 'Secure port-based LAN authentication before granting network access', answer: '802.1X + RADIUS + NAC', trap: 'MAC Filtering alone (trivially spoofed)' },
        { cat: 'Wireless', trigger: 'Replace vulnerable WPA2-PSK offline dictionary attacks', answer: 'WPA3-Personal (SAE / Simultaneous Authentication of Equals)', trap: 'WEP or WPS (both broken)' }
      ]
    },
    scripting: {
      name: 'RHEL Bash & PowerShell Automation',
      rubric: [
        { id: 'SH1', domain: '1. Bash Strict Mode & Defensive Patterns', items: ['Always start production scripts with set -euo pipefail and IFS=$"\\n\\t"', 'Double-quote all variable & command expansions ("${VAR}", "$(cmd)")', 'Use default fallback expansions ("${1:-default}") and strict error exits ("${1:?missing arg}")', 'Prefer Bash [[ ... ]] test syntax over legacy POSIX [ ... ]'] },
        { id: 'SH2', domain: '2. Temp Files, Traps & Lifecycle', items: ['Allocate temp directories safely with mktemp -d (never hardcoded /tmp files)', 'Bind cleanup functions via trap cleanup EXIT INT TERM', 'Handle non-zero exit codes cleanly without crashing set -e pipelines'] },
        { id: 'SH3', domain: '3. Text Streams & Log Parsing', items: ['Filter and extract fields with grep -E, awk, sed, cut, sort -u, jq', 'Read line-by-line safely using while IFS= read -r line; do ... done < file', 'Use associative arrays (declare -A) and indexed arrays safely'] },
        { id: 'SH4', domain: '4. RHEL Ops & Security Scripting', items: ['Automate service checks via systemctl is-active --quiet and journalctl -u -n', 'Validate sudoers drop-ins via visudo -cf before applying', 'Restore SELinux contexts with restorecon -R and reload firewall-cmd --permanent'] },
        { id: 'PS1', domain: '5. Modern PowerShell Cmdlet & Pipeline Design', items: ['Use Approved Verbs (Get/Set/New/Invoke/Test) in PascalCase Verb-Noun functions', 'Decorate functions with [CmdletBinding(SupportsShouldProcess)]', 'Implement begin {}, process {}, end {} blocks for pipeline streaming', 'Emit strongly-typed [PSCustomObject] instead of calling Format-Table inside functions'] },
        { id: 'PS2', domain: '6. PowerShell 5.1 & 7+ Cross-Version Safety', items: ['Set $ErrorActionPreference = "Stop" and catch specific .NET exceptions in try/catch/finally', 'Avoid PS7-only ?? / && / || operators in shared Windows PS 5.1 scripts', 'Wrap scalar-or-array counts in @($result).Count for PS 5.1 safety', 'Anchor script directory using $PSScriptRoot + Set-Location before relative paths'] }
      ],
      keywords: [
        { cat: 'Bash Safety', trigger: 'Stop script immediately on failed command, unset var, or failed pipe', answer: 'set -euo pipefail', trap: 'Using set -e alone (hides failures inside pipe left-hand commands!)' },
        { cat: 'Bash Safety', trigger: 'Safely clean up temp files even if user presses Ctrl+C', answer: 'TMPDIR=$(mktemp -d); trap \'rm -rf "$TMPDIR"\' EXIT INT TERM', trap: 'Deleting /tmp/myfile at the bottom of the script (skipped on early error)' },
        { cat: 'Bash Loops', trigger: 'Safely iterate filenames containing spaces', answer: 'for f in *.log; do cmd "$f"; done (or find -print0 | xargs -0)', trap: 'for f in $(ls *.log) (breaks on spaces & globs!)' },
        { cat: 'PowerShell', trigger: 'Check item count safely in PowerShell 5.1 even when 0 or 1 result returns', answer: '@($result).Count', trap: '$result.Count (returns $null or fails on scalar in StrictMode)' },
        { cat: 'PowerShell', trigger: 'Chain commands safely in Windows PowerShell 5.1', answer: 'cmd1; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; cmd2', trap: 'Using && or || (parse error in Windows PowerShell 5.1!)' },
        { cat: 'PowerShell', trigger: 'Return structured reusable data from a PowerShell function', answer: 'Emit [PSCustomObject]@{ Key = Value }', trap: 'Calling Format-Table inside a function (destroys pipeline objects!)' }
      ]
    },
    shelldeck: {
      name: 'ShellDeck Cross-Platform CLI Mastery',
      rubric: [
        { id: 'CL1', domain: '1. Linux Navigation, Search & Text', items: ['find with -name, -type, -mtime, -size, -perm, -exec', 'ripgrep / grep -rnE, awk field extraction, sed in-place edits', 'tar, rsync -avz --delete, chmod/chown/setfacl'] },
        { id: 'CL2', domain: '2. Networking & Diagnostics', items: ['ss -tulnp (replace deprecated netstat), ip addr, ip route', 'curl -fsSL, dig +short, nc -zv port testing, tcpdump -i any', 'firewall-cmd --list-all, ufw, nftables'] },
        { id: 'CL3', domain: '3. Containers, Git & Cloud CLI', items: ['docker / podman ps, logs -f, exec -it, build, compose up -d', 'kubectl get pods -A, describe, logs, apply -f, rollout status', 'git status, diff, rebase, cherry-pick, stash, bisect'] },
        { id: 'CL4', domain: '4. Windows PowerShell Administration', items: ['Get-Process, Get-Service, Get-CimInstance, Get-NetTCPConnection', 'Test-NetConnection -Port, Resolve-DnsName, Get-WinEvent', 'Where-Object, Select-Object, Sort-Object, Export-Csv'] }
      ],
      keywords: [
        { cat: 'Networking', trigger: 'Show listening TCP/UDP sockets and owning PIDs on modern Linux', answer: 'ss -tulnp', trap: 'netstat (deprecated/often not installed on RHEL 9/10)' },
        { cat: 'Files', trigger: 'Mirror directory efficiently over SSH deleting stale destination files', answer: 'rsync -avz --delete src/ user@host:/dst/', trap: 'scp -r (re-copies everything, cannot delete stale files)' },
        { cat: 'PowerShell', trigger: 'Test remote TCP port 443 connectivity from Windows PowerShell', answer: 'Test-NetConnection -ComputerName host -Port 443', trap: 'ping (ICMP only, blocked by firewalls)' },
        { cat: 'Containers', trigger: 'Inspect why a Kubernetes pod is stuck in CrashLoopBackOff', answer: 'kubectl describe pod <name> && kubectl logs <name> --previous', trap: 'Running kubectl logs without --previous (misses crashed container output)' }
      ]
    },
    multicert: {
      name: 'Multi-Certification Training Hub (AWS · RHCSA · Security+)',
      rubric: [
        { id: 'MC1', domain: 'AWS SAA-C03 Core (4 Domains)', items: ['D1 Secure (30%): IAM/STS/SCPs, Gateway vs Interface Endpoints, KMS, OAC, WAF, Object Lock', 'D2 Resilient (26%): Multi-AZ vs Read Replica, ALB/NLB/GWLB, SQS/SNS/EventBridge, DR Tiers (Pilot Light vs Warm Standby)', 'D3 High-Performing (24%): EBS gp3/io2, EFS/FSx, RDS Proxy, DAX, Redis vs Memcached, S3 Tables (Iceberg)', 'D4 Cost-Optimized (20%): Intelligent-Tiering, EFS-IA, Savings Plans, Spot on EMR Task Nodes, Cost Anomaly Detection'] },
        { id: 'MC2', domain: 'RHCSA EX200 Core (RHEL 9/10)', items: ['GRUB2 root password reset + touch /.autorelabel', 'LVM create/extend + xfs_growfs + UUID /etc/fstab mounts', 'SELinux fcontext/port + restorecon -Rv + firewall-cmd', 'Rootless Podman containers + systemd Quadlets + loginctl enable-linger'] },
        { id: 'MC3', domain: 'CompTIA Security+ (SY0-701) Core', items: ['PKI, Digital Signatures, Salting/Key Stretching, TLS/ACM', 'SQLi/XSS/CSRF/Password Spraying/Credential Stuffing mitigations', 'Zero Trust, DMZ, 802.1X, SPF/DKIM/DMARC, SAML/OAuth/OIDC', 'PICERL Incident Response, Order of Volatility, SLE/ALE Risk Math'] }
      ],
      keywords: [
        { cat: 'AWS SAA-C03', trigger: 'Private EC2 -> S3 without internet + cut NAT fees', answer: 'Gateway VPC Endpoint for S3 (FREE) + Bucket Policy (aws:SourceVpce)', trap: 'Interface Endpoint ($/hr) or NAT Gateway ($/GB)' },
        { cat: 'AWS SAA-C03', trigger: 'RDS heavy read queries slowing down writes', answer: 'RDS / Aurora Read Replica', trap: 'RDS Multi-AZ (standby cannot serve reads!)' },
        { cat: 'RHCSA EX200', trigger: 'Extend XFS logical volume online on RHEL', answer: 'lvextend -r -L +500M /dev/vg/lv (uses xfs_growfs)', trap: 'resize2fs (ext4 only!)' },
        { cat: 'RHCSA EX200', trigger: 'SELinux blocks custom web root /webdata', answer: 'semanage fcontext -a -t httpd_sys_content_t "/webdata(/.*)?" && restorecon -Rv /webdata', trap: 'chcon alone (does not survive relabel)' },
        { cat: 'Security+', trigger: 'Guarantee non-repudiation & integrity on a message', answer: 'Digital Signature (Sender PRIVATE key)', trap: 'Receiver Public key (confidentiality only)' },
        { cat: 'Security+', trigger: 'Stop SQL Injection in application code', answer: 'Parameterized Queries / Prepared Statements', trap: 'HTTPS alone or client-side validation' }
      ]
    }
  };

  const trackKey = detectTrack();
  const track = TRACK_DATA[trackKey] || TRACK_DATA.multicert;
  const MASTERY_KEY = `ag_flagship_rubric_mastery_${trackKey}_v1`;
  const CAR_KEY = `ag_flagship_car_enabled_${trackKey}_v1`;

  let mastered = new Set((() => { try { return JSON.parse(localStorage.getItem(MASTERY_KEY)) || []; } catch { return []; } })());
  function saveMastery() { try { localStorage.setItem(MASTERY_KEY, JSON.stringify(Array.from(mastered))); } catch {} }

  // Harvest extra live questions from host app globals (read-only, zero mutation)
  function harvestHostQuestions() {
    const out = [];
    try {
      if (Array.isArray(window.RHEL10_QUESTS)) {
        window.RHEL10_QUESTS.forEach((q, i) => {
          const prompt = q.prompt || q.mission || q.title || q.description;
          const ans = q.expected || q.solution || q.command || (Array.isArray(q.commands) ? q.commands.join(' ; ') : '');
          if (prompt && ans) out.push({ cat: q.domain || 'RHEL Lab', prompt: `Lab ${i + 1}: ${prompt}`, answer: ans, trap: q.hint || '' });
        });
      }
      const qArr = window.QUESTIONS_DATA || window.questions || window.examQuestions;
      if (Array.isArray(qArr)) {
        qArr.slice(0, 120).forEach((q, i) => {
          const prompt = q.question || q.prompt || q.q;
          let ans = '';
          if (Array.isArray(q.options) && typeof q.answer === 'number' && q.options[q.answer]) ans = q.options[q.answer];
          else if (typeof q.answer === 'string') ans = q.answer;
          else if (q.correctAnswer) ans = q.correctAnswer;
          if (prompt && ans) out.push({ cat: q.domain || 'Mock Quiz', prompt: `Question ${i + 1}: ${prompt}`, answer: String(ans), trap: q.explanation || q.rationale || '' });
        });
      }
      if (Array.isArray(window.CURRICULUM)) {
        window.CURRICULUM.forEach(mod => {
          (mod.lessons || []).forEach(l => {
            if (l.prompt && l.solution) out.push({ cat: mod.title || 'Bash Lab', prompt: l.prompt, answer: l.solution, trap: l.hint || '' });
          });
        });
      }
    } catch {}
    return out;
  }

  function esc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  // Car Mode Audio Engine
  const car = {
    playing: false, deck: 'keywords', items: [], index: 0, pauseSec: 4, rate: 1.0,
    runToken: 0, timer: null, wakeLock: null, audioCtx: null, keepAlive: null
  };

  function chime(type) {
    if (window.SonicSFX && typeof window.SonicSFX.play === 'function') {
      window.SonicSFX.play(type === 'think' ? 'checkpoint' : 'ring');
      return;
    }
    try {
      if (!car.audioCtx) car.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (car.audioCtx.state === 'suspended') car.audioCtx.resume();
      const now = car.audioCtx.currentTime;
      (type === 'think' ? [523.25] : [587.33, 783.99]).forEach((f, i) => {
        const o = car.audioCtx.createOscillator(), g = car.audioCtx.createGain();
        o.type = 'sine'; o.frequency.setValueAtTime(f, now + i * 0.12);
        g.gain.setValueAtTime(0.001, now + i * 0.12);
        g.gain.exponentialRampToValueAtTime(0.07, now + i * 0.12 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.24);
        o.connect(g); g.connect(car.audioCtx.destination);
        o.start(now + i * 0.12); o.stop(now + i * 0.12 + 0.25);
      });
    } catch {}
  }

  function buildCarDeck() {
    if (car.deck === 'keywords') {
      car.items = track.keywords.map((k, i) => ({
        meta: `Keyword ${i + 1} · ${k.cat}`,
        prompt: `When you see: ${k.trigger}`,
        answer: k.answer,
        trap: `Ignore: ${k.trap}`
      }));
    } else if (car.deck === 'rubric') {
      const list = [];
      track.rubric.forEach(g => {
        g.items.forEach((txt, idx) => {
          if (!mastered.has(`${g.id}_${idx}`)) {
            list.push({ meta: g.domain, prompt: `Official Rubric Skill: ${txt}`, answer: 'Recall the exact tool, command, or architecture for this objective.', trap: g.domain });
          }
        });
      });
      car.items = list;
    } else {
      const harvested = harvestHostQuestions();
      car.items = harvested.length ? harvested.map((h, i) => ({ meta: h.cat, prompt: h.prompt, answer: h.answer, trap: h.trap })) : track.keywords.map((k, i) => ({ meta: k.cat, prompt: k.trigger, answer: k.answer, trap: k.trap }));
    }
    car.index = 0;
  }

  function speakAsync(text, token, phaseLabel) {
    return new Promise(resolve => {
      if (token !== car.runToken || !car.playing) { resolve(); return; }
      if (window.Narrator && window.Narrator.isSupported()) {
        window.Narrator.speak(text, {
          rate: car.rate,
          onChunk: (idx, total) => {
            if (token === car.runToken && car.playing && phaseLabel) {
              const pEl = document.getElementById('agCarPhase');
              if (pEl) pEl.textContent = `${phaseLabel} (${idx}/${total})`;
            }
          }
        }).then(() => resolve());
        return;
      }
      if (!('speechSynthesis' in window)) { resolve(); return; }
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text));
      u.rate = car.rate;
      u.onend = () => resolve(); u.onerror = () => resolve();
      window.speechSynthesis.speak(u);
    });
  }

  function waitSec(sec, token) {
    return new Promise(resolve => {
      const fill = document.getElementById('agCarFill');
      const start = performance.now(), ms = sec * 1000;
      clearInterval(car.timer);
      if (fill) fill.style.width = '0%';
      car.timer = setInterval(() => {
        if (token !== car.runToken || !car.playing) { clearInterval(car.timer); if (fill) fill.style.width = '0%'; resolve(); return; }
        const p = Math.min(100, ((performance.now() - start) / ms) * 100);
        if (fill) fill.style.width = p + '%';
        if (p >= 100) { clearInterval(car.timer); resolve(); }
      }, 80);
    });
  }

  async function carLoop(token) {
    while (car.playing && token === car.runToken) {
      if (!car.items.length) { stopCar(); return; }
      const it = car.items[car.index];
      updateCarCard('LISTENING — PROMPT', false);
      await speakAsync(it.prompt, token, 'LISTENING — PROMPT');
      if (!car.playing || token !== car.runToken) return;
      chime('think');
      updateCarCard(`THINK NOW (${car.pauseSec}s)`, false);
      await waitSec(car.pauseSec, token);
      if (!car.playing || token !== car.runToken) return;
      chime('answer');
      updateCarCard('ANSWER REVEAL', true);
      await speakAsync(`${it.answer}. ${it.trap || ''}`, token, 'ANSWER REVEAL');
      if (!car.playing || token !== car.runToken) return;
      await waitSec(1.3, token);
      if (!car.playing || token !== car.runToken) return;
      car.index = (car.index + 1) % car.items.length;
    }
  }

  function updateCarCard(phase, showAns) {
    const it = car.items[car.index];
    const pEl = document.getElementById('agCarPhase');
    const cEl = document.getElementById('agCarMeta');
    const qEl = document.getElementById('agCarPrompt');
    const aEl = document.getElementById('agCarAns');
    if (pEl) pEl.textContent = phase;
    if (!it) {
      if (cEl) cEl.textContent = '0 of 0';
      if (qEl) qEl.textContent = 'No items left in this filter (all mastered!). Switch deck above.';
      if (aEl) aEl.textContent = '';
      return;
    }
    if (cEl) cEl.textContent = `Item ${car.index + 1} of ${car.items.length} · ${it.meta}`;
    if (qEl) qEl.textContent = it.prompt;
    if (aEl) {
      aEl.className = 'ag-car-ans' + (showAns ? '' : ' dim');
      aEl.innerHTML = showAns ? `${esc(it.answer)}<div class="ag-trap" style="margin-top:6px;">${esc(it.trap || '')}</div>` : `Think pause (${car.pauseSec}s) — answer reveals automatically...`;
    }
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({ title: it.meta, artist: track.name, album: 'Car Mode' });
        navigator.mediaSession.playbackState = car.playing ? 'playing' : 'paused';
      } catch {}
    }
  }

  async function startCar() {
    if (!car.items.length) buildCarDeck();
    if (!car.items.length) return;
    car.playing = true; car.runToken++;
    const btn = document.getElementById('agCarPlayBtn');
    if (btn) { btn.textContent = 'PAUSE DRIVE SESSION'; btn.classList.add('playing'); }
    try { const nb = window.NativeTTS || window.RhelStudyBridge; if (nb && typeof nb.setKeepScreenOn === 'function') nb.setKeepScreenOn(true); } catch {}
    if ('wakeLock' in navigator) { try { car.wakeLock = await navigator.wakeLock.request('screen'); } catch {} }
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('play', () => { if (!car.playing) startCar(); });
        navigator.mediaSession.setActionHandler('pause', () => stopCar());
        navigator.mediaSession.setActionHandler('nexttrack', () => stepCar(1));
        navigator.mediaSession.setActionHandler('previoustrack', () => stepCar(0));
      } catch {}
    }
    carLoop(car.runToken);
  }

  function stopCar() {
    car.playing = false; car.runToken++;
    clearInterval(car.timer);
    if (window.Narrator) window.Narrator.stop();
    else if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    try { const nb = window.NativeTTS || window.RhelStudyBridge; if (nb && typeof nb.setKeepScreenOn === 'function') nb.setKeepScreenOn(false); } catch {}
    if (car.wakeLock) { try { car.wakeLock.release(); } catch {} car.wakeLock = null; }
    const btn = document.getElementById('agCarPlayBtn');
    if (btn) { btn.textContent = 'START DRIVE SESSION'; btn.classList.remove('playing'); }
    const fill = document.getElementById('agCarFill');
    if (fill) fill.style.width = '0%';
    updateCarCard('PAUSED', false);
  }

  function stepCar(delta) {
    if (!car.items.length) return;
    if (delta !== 0) car.index = (car.index + delta + car.items.length) % car.items.length;
    if (car.playing) {
      car.runToken++; clearInterval(car.timer);
      if (window.Narrator) window.Narrator.stop();
    else if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      carLoop(car.runToken);
    } else updateCarCard('READY', false);
  }

  // UI Rendering
  let activeTab = 'rubric';
  let rubricFilter = 'all';
  let rubricSearch = '';
  let kwSearch = '';
  let kwFlash = false;

  function renderModalBody() {
    const body = document.getElementById('agModalBody');
    if (!body) return;
    document.querySelectorAll('.ag-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === activeTab));

    if (activeTab === 'rubric') {
      const allIds = [];
      track.rubric.forEach(g => g.items.forEach((_, i) => allIds.push(`${g.id}_${i}`)));
      const doneN = allIds.filter(id => mastered.has(id)).length;
      const pct = allIds.length ? Math.round((doneN / allIds.length) * 100) : 0;
      const q = rubricSearch.trim().toLowerCase();

      let cardsHtml = '';
      track.rubric.forEach(g => {
        const gIds = g.items.map((_, i) => `${g.id}_${i}`);
        const gDone = gIds.filter(id => mastered.has(id)).length;
        const vis = g.items.map((txt, i) => ({ id: `${g.id}_${i}`, txt })).filter(x => {
          const isD = mastered.has(x.id);
          if (rubricFilter === 'unmastered' && isD) return false;
          if (rubricFilter === 'mastered' && !isD) return false;
          if (q && !(g.domain + ' ' + x.txt).toLowerCase().includes(q)) return false;
          return true;
        });
        if (!vis.length) return;
        const allOn = gDone === gIds.length;
        cardsHtml += `
          <div class="ag-card">
            <div class="ag-card-head">
              <strong>${esc(g.domain)}</strong>
              <div style="display:flex; gap:8px; align-items:center;">
                <span class="ag-pill ${allOn ? 'ok' : ''}">${gDone}/${gIds.length} Mastered</span>
                <button type="button" class="ag-dock-btn" data-check-grp="${g.id}">${allOn ? 'Uncheck All' : 'Check All'}</button>
              </div>
            </div>
            ${vis.map(x => `<label class="ag-chk ${mastered.has(x.id) ? 'done' : ''}"><input type="checkbox" data-rid="${x.id}" ${mastered.has(x.id) ? 'checked' : ''}><span>${esc(x.txt)}</span></label>`).join('')}
          </div>`;
      });

      body.innerHTML = `
        <div class="ag-card">
          <div class="ag-card-head">
            <div>
              <strong style="font-size:15px;">${esc(track.name)} — Official Rubric Mastery Checklist</strong>
              <div style="font-size:12px; color:#8b949e;">Checkmark what you mastered (saved offline). Unmastered items sync automatically into Car Mode.</div>
            </div>
            <strong style="font-family:ui-monospace,monospace; color:#3fb950; font-size:15px;">${doneN} / ${allIds.length} (${pct}%)</strong>
          </div>
          <div class="ag-track"><div class="ag-fill" style="width:${pct}%;"></div></div>
          <div class="ag-controls">
            <input class="ag-input" id="agRubSearch" type="search" value="${esc(rubricSearch)}" placeholder="Search rubric objectives...">
            <button type="button" class="ag-dock-btn ${rubricFilter === 'all' ? 'car-btn on' : ''}" data-rflt="all">All</button>
            <button type="button" class="ag-dock-btn ${rubricFilter === 'unmastered' ? 'car-btn on' : ''}" data-rflt="unmastered">Unmastered</button>
            <button type="button" class="ag-dock-btn ${rubricFilter === 'mastered' ? 'car-btn on' : ''}" data-rflt="mastered">Mastered</button>
            <button type="button" class="ag-dock-btn car-btn" id="agRubDrillCar">Drill Unmastered in Car Mode &rarr;</button>
          </div>
        </div>
        ${cardsHtml || '<div class="ag-card"><p style="color:#8b949e;">No rubric items match this filter.</p></div>'}
      `;

      const inp = document.getElementById('agRubSearch');
      if (inp) inp.oninput = e => { const pos = e.target.selectionStart; rubricSearch = e.target.value; renderModalBody(); const n = document.getElementById('agRubSearch'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } };
      body.querySelectorAll('[data-rflt]').forEach(b => b.onclick = () => { rubricFilter = b.dataset.rflt; renderModalBody(); });
      body.querySelectorAll('input[data-rid]').forEach(cb => cb.onchange = () => { cb.checked ? mastered.add(cb.dataset.rid) : mastered.delete(cb.dataset.rid); saveMastery(); renderModalBody(); });
      body.querySelectorAll('[data-check-grp]').forEach(b => b.onclick = () => {
        const g = track.rubric.find(x => x.id === b.dataset.checkGrp);
        if (!g) return;
        const ids = g.items.map((_, i) => `${g.id}_${i}`);
        const allOn = ids.every(id => mastered.has(id));
        ids.forEach(id => allOn ? mastered.delete(id) : mastered.add(id));
        saveMastery(); renderModalBody();
      });
      const dBtn = document.getElementById('agRubDrillCar');
      if (dBtn) dBtn.onclick = () => { car.deck = 'rubric'; openOverlay('car'); };

    } else if (activeTab === 'keywords') {
      const q = kwSearch.trim().toLowerCase();
      const rows = track.keywords.filter(r => !q || (r.cat + ' ' + r.trigger + ' ' + r.answer + ' ' + r.trap).toLowerCase().includes(q));
      body.innerHTML = `
        <div class="ag-card">
          <div class="ag-card-head">
            <strong>${esc(track.name)} — Instant Keyword &amp; Command Decoder (${rows.length} Rules)</strong>
            <button type="button" class="ag-dock-btn ${kwFlash ? 'car-btn on' : ''}" id="agKwFlash">Flash-Test Mode: ${kwFlash ? 'ON' : 'OFF'}</button>
          </div>
          <div class="ag-controls">
            <input class="ag-input" id="agKwSearch" type="search" value="${esc(kwSearch)}" placeholder="Search exam trigger phrase or command...">
            <button type="button" class="ag-dock-btn car-btn" id="agKwToCar">Play in Car Mode &rarr;</button>
          </div>
          <div class="ag-table-wrap">
            <table class="ag-table">
              <thead><tr><th>Category</th><th>When You See (Trigger)</th><th>Automatically Choose</th><th>Distractor Trap</th></tr></thead>
              <tbody>
                ${rows.map(r => `<tr><td><span class="ag-pill">${esc(r.cat)}</span></td><td>${esc(r.trigger)}</td><td class="ag-ans ${kwFlash ? 'blur' : ''}" onclick="this.classList.remove('blur')">${esc(r.answer)}</td><td class="ag-trap">${esc(r.trap)}</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>`;
      const ki = document.getElementById('agKwSearch');
      if (ki) ki.oninput = e => { const pos = e.target.selectionStart; kwSearch = e.target.value; renderModalBody(); const n = document.getElementById('agKwSearch'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } };
      document.getElementById('agKwFlash').onclick = () => { kwFlash = !kwFlash; renderModalBody(); };
      document.getElementById('agKwToCar').onclick = () => { car.deck = 'keywords'; openOverlay('car'); };

    } else {
      const hostQCount = harvestHostQuestions().length;
      buildCarDeck();
      body.innerHTML = `
        <div class="ag-card" style="border-color:rgba(255,153,0,0.6);">
          <div class="ag-card-head">
            <span class="ag-pill orange" id="agCarPhase">READY</span>
            <span class="ag-pill" id="agCarMeta">Item 1 of ${car.items.length}</span>
          </div>
          <div class="ag-car-prompt" id="agCarPrompt"></div>
          <div class="ag-car-ans dim" id="agCarAns"></div>
          <div class="ag-track"><div class="ag-fill" id="agCarFill" style="background:#ff9900;"></div></div>
          <div class="ag-big-row">
            <button type="button" class="ag-big-btn" id="agCarPrev">REPEAT</button>
            <button type="button" class="ag-big-btn primary" id="agCarPlayBtn">START DRIVE SESSION</button>
            <button type="button" class="ag-big-btn" id="agCarNext">NEXT</button>
          </div>
        </div>
        <div class="ag-card">
          <div class="ag-controls">
            <select class="ag-select" id="agCarDeckSel">
              <option value="keywords" ${car.deck === 'keywords' ? 'selected' : ''}>1. Instant Keyword Rapid-Fire (${track.keywords.length})</option>
              <option value="rubric" ${car.deck === 'rubric' ? 'selected' : ''}>2. Unmastered Official Rubric Skills</option>
              ${hostQCount ? `<option value="host" ${car.deck === 'host' ? 'selected' : ''}>3. Live App Questions &amp; Labs (${hostQCount})</option>` : ''}
            </select>
            <select class="ag-select" id="agCarPauseSel">
              <option value="2" ${car.pauseSec === 2 ? 'selected' : ''}>Think Pause: 2s</option>
              <option value="4" ${car.pauseSec === 4 ? 'selected' : ''}>Think Pause: 4s</option>
              <option value="6" ${car.pauseSec === 6 ? 'selected' : ''}>Think Pause: 6s</option>
              <option value="8" ${car.pauseSec === 8 ? 'selected' : ''}>Think Pause: 8s</option>
            </select>
            <select class="ag-select" id="agCarRateSel">
              <option value="0.9" ${car.rate === 0.9 ? 'selected' : ''}>Speed: 0.9x</option>
              <option value="1" ${car.rate === 1 ? 'selected' : ''}>Speed: 1.0x</option>
              <option value="1.15" ${car.rate === 1.15 ? 'selected' : ''}>Speed: 1.15x</option>
              <option value="1.3" ${car.rate === 1.3 ? 'selected' : ''}>Speed: 1.3x</option>
            </select>
          </div>
          <div style="font-size:12px; color:#8b949e;">Eyes-free active recall with Wake Lock + steering-wheel Bluetooth MediaSession controls. Your host terminal/lab remains untouched underneath — tap <strong>Exit Overlay / Car Mode OFF</strong> when parked to return right where you left off.</div>
        </div>`;
      updateCarCard('READY', false);
      document.getElementById('agCarPlayBtn').onclick = () => car.playing ? stopCar() : startCar();
      document.getElementById('agCarNext').onclick = () => stepCar(1);
      document.getElementById('agCarPrev').onclick = () => stepCar(0);
      document.getElementById('agCarDeckSel').onchange = e => { stopCar(); car.deck = e.target.value; buildCarDeck(); updateCarCard('READY', false); };
      document.getElementById('agCarPauseSel').onchange = e => { car.pauseSec = Number(e.target.value); };
      document.getElementById('agCarRateSel').onchange = e => { car.rate = Number(e.target.value); };
    }
  }

  function syncDockToggle(isCarOn) {
    const btn = document.getElementById('agDockCarBtn');
    const lbl = document.getElementById('agDockCarLbl');
    if (btn) btn.classList.toggle('on', isCarOn);
    if (lbl) lbl.textContent = isCarOn ? 'Car Mode: ON' : 'Car Mode: OFF';
    try { localStorage.setItem(CAR_KEY, isCarOn ? '1' : '0'); } catch {}
  }

  function openOverlay(tab) {
    activeTab = tab;
    if (tab === 'car') syncDockToggle(true);
    const modal = document.getElementById('ag-flagship-modal');
    if (modal) modal.classList.add('open');
    renderModalBody();
  }

  function closeOverlay() {
    stopCar();
    syncDockToggle(false);
    const modal = document.getElementById('ag-flagship-modal');
    if (modal) modal.classList.remove('open');
  }

  function mountUI() {
    if (document.getElementById('ag-flagship-dock')) return;
    const dock = document.createElement('div');
    dock.id = 'ag-flagship-dock';
    dock.innerHTML = `
      <button type="button" class="ag-dock-btn car-btn ag-dock-item" id="agDockCarBtn" title="Toggle Hands-Free Car Mode">
        <span id="agDockCarLbl">Car Mode: OFF</span>
        <span class="ag-dock-switch" aria-hidden="true"></span>
      </button>
      <button type="button" class="ag-dock-btn ag-dock-item" id="agDockRubricBtn">Rubric</button>
      <button type="button" class="ag-dock-btn ag-dock-item" id="agDockKwBtn">Keywords</button>
      <button type="button" class="ag-dock-btn" id="agDockMinBtn" title="Collapse/Expand Study Bar" style="padding:6px 8px;">&ndash;</button>
    `;
    document.body.appendChild(dock);

    const modal = document.createElement('div');
    modal.id = 'ag-flagship-modal';
    modal.innerHTML = `
      <div class="ag-modal-head">
        <div class="ag-modal-tabs">
          <button type="button" class="ag-tab-btn" data-tab="car">Car Mode</button>
          <button type="button" class="ag-tab-btn" data-tab="rubric">Official Rubric</button>
          <button type="button" class="ag-tab-btn" data-tab="keywords">Keyword Decoder</button>
        </div>
        <button type="button" class="ag-close-btn" id="agModalClose">Car Mode OFF / Close</button>
      </div>
      <div class="ag-modal-body" id="agModalBody"></div>
    `;
    document.body.appendChild(modal);

    document.getElementById('agDockCarBtn').onclick = () => {
      const m = document.getElementById('ag-flagship-modal');
      if (m.classList.contains('open') && activeTab === 'car') closeOverlay();
      else openOverlay('car');
    };
    document.getElementById('agDockRubricBtn').onclick = () => openOverlay('rubric');
    document.getElementById('agDockKwBtn').onclick = () => openOverlay('keywords');
    document.getElementById('agDockMinBtn').onclick = (e) => {
      dock.classList.toggle('collapsed');
      e.target.textContent = dock.classList.contains('collapsed') ? 'Study' : '–';
    };
    document.getElementById('agModalClose').onclick = closeOverlay;
    modal.querySelectorAll('.ag-tab-btn').forEach(b => b.onclick = () => {
      if (activeTab === 'car' && b.dataset.tab !== 'car') stopCar();
      openOverlay(b.dataset.tab);
    });

    // Respect persisted Car Mode ON toggle cleanly on relaunch
    try {
      if (localStorage.getItem(CAR_KEY) === '1') openOverlay('car');
    } catch {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountUI);
  else mountUI();
})();
