# ═══════════════════════════════════════════════════════════════════════════════
# AppArmor Profile for Traefik
# ═══════════════════════════════════════════════════════════════════════════════
# Installation:
#   sudo cp security/container-security/apparmor-traefik.profile /etc/apparmor.d/docker-traefik
#   sudo apparmor_parser -r /etc/apparmor.d/docker-traefik
# ═══════════════════════════════════════════════════════════════════════════════

#include <tunables/global>

profile docker-traefik flags=(attach_disconnected,mediate_deleted) {
  #include <abstractions/base>
  #include <abstractions/nameservice>

  # Allow network access
  network inet tcp,
  network inet udp,
  network inet6 tcp,
  network inet6 udp,
  network unix stream,

  # Allow reading system info
  /proc/sys/kernel/random/uuid r,
  /proc/*/net/if_inet6 r,
  /proc/net/if_inet6 r,
  /sys/kernel/mm/transparent_hugepage/enabled r,

  # Allow reading config files (mounted as read-only)
  /etc/traefik/** r,
  /certs/** r,
  /logs/** rw,
  /tmp/** rw,

  # Allow reading Docker socket (read-only)
  /var/run/docker.sock r,

  # Allow Traefik binary execution
  /traefik ix,
  /usr/local/bin/traefik ix,

  # Deny everything else
  deny /etc/shadow r,
  deny /etc/passwd w,
  deny /root/** rw,
  deny /home/** rw,
  deny /boot/** rw,
  deny /sys/kernel/security/** rw,
}
