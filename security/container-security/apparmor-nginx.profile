# ═══════════════════════════════════════════════════════════════════════════════
# AppArmor Profile for Nginx/Varnish/HAProxy (Static/Cache/LB containers)
# ═══════════════════════════════════════════════════════════════════════════════
# Installation:
#   sudo cp security/container-security/apparmor-nginx.profile /etc/apparmor.d/docker-nginx
#   sudo apparmor_parser -r /etc/apparmor.d/docker-nginx
# ═══════════════════════════════════════════════════════════════════════════════

#include <tunables/global>

profile docker-nginx flags=(attach_disconnected,mediate_deleted) {
  #include <abstractions/base>
  #include <abstractions/nameservice>

  network inet tcp,
  network inet udp,
  network unix stream,

  # Nginx runtime files
  /var/cache/nginx/** rw,
  /var/run/nginx.pid rw,
  /var/run/*.pid rw,
  /tmp/** rw,

  # Static files (read-only)
  /var/www/static/** r,
  /usr/share/nginx/html/** r,

  # Config (read-only)
  /etc/nginx/** r,

  # Nginx binary
  /usr/sbin/nginx ix,

  # Deny sensitive paths
  deny /etc/shadow r,
  deny /root/** rw,
  deny /home/** rw,
  deny /proc/*/mem rw,
  deny /sys/kernel/security/** rw,
}
