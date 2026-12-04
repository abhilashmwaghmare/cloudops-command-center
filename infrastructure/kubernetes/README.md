# Kubernetes Manifests (`infrastructure/kubernetes/`)

Contains raw Kubernetes manifests tested for local clusters (Minikube / kind) without requiring Amazon EKS:
- Namespace (`cloudops`)
- Deployments & Services for Frontend, API Gateway, all 9 backend microservices, PostgreSQL, Redis, and Monitoring Stack
- ConfigMaps & Secret templates (never real secrets)
- Ingress, Readiness/Liveness probes, Resource requests/limits, and HorizontalPodAutoscalers (HPA)

- **Implementation Phase**: Phase 9
