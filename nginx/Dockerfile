# ══════════════════════════════════════════════════════════════════════════════
#  ClaimX – Nginx Dockerfile
#
#  Production reverse proxy / load balancer
#  Used in docker-compose for local & staging environments.
#  In production (K8s), the Ingress Controller handles this role.
#
#  Build:
#    docker build -t claimx-nginx ./nginx
# ══════════════════════════════════════════════════════════════════════════════

FROM nginx:1.25-alpine

LABEL maintainer="ClaimX Platform Team"
LABEL component="reverse-proxy"

# Remove default config
RUN rm /etc/nginx/conf.d/default.conf

# Copy production nginx config
COPY nginx.conf /etc/nginx/nginx.conf

# Copy custom error pages
COPY error-pages/ /usr/share/nginx/html/

# Copy SSL directory placeholder (mount real certs at runtime)
RUN mkdir -p /etc/nginx/ssl

# Security: run as non-root where possible
RUN chown -R nginx:nginx /var/cache/nginx /var/log/nginx

EXPOSE 80 443

# Health check
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
    CMD wget -qO- http://localhost/nginx-health || exit 1

CMD ["nginx", "-g", "daemon off;"]
