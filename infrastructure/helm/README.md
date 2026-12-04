# Helm Charts (`infrastructure/helm/`)

Contains the umbrella Helm chart `cloudops-command-center` with:
- `values.yaml` (base defaults)
- `values-dev.yaml` (Minikube / kind local student values)
- `values-prod.yaml` (hardened production values with HPA & strict resource limits)

- **Implementation Phase**: Phase 9
