#!/usr/bin/env bash
# One-time: lets GitHub Actions deploy Crumb (.github/workflows/deploy.yml) without a stored key,
# using Workload Identity Federation limited to one repository.
#
#   PROJECT_ID=my-crumb GITHUB_REPO=owner/repo pnpm setup:github-deploy
#
# Run after scripts/setup-gcp.sh, signed in with an account that owns the project. It creates a
# "crumb-deployer" service account with only the roles a deploy needs, a workload identity
# pool and provider that trust GitHub's tokens for GITHUB_REPO only, and prints the
# repository variables to set (or sets them, if the gh CLI is signed in).
set -euo pipefail

PROJECT_ID="${PROJECT_ID:-$(gcloud config get-value project 2>/dev/null)}"
[[ -n "$PROJECT_ID" ]] || { echo "Set PROJECT_ID" >&2; exit 1; }
[[ -n "${GITHUB_REPO:-}" ]] || { echo "Set GITHUB_REPO=owner/repo" >&2; exit 1; }
POOL="${POOL:-github}"
PROVIDER="${PROVIDER:-crumb-repo}"
SA_NAME="crumb-deployer"
SA="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
RUNTIME_SA="crumb-api@${PROJECT_ID}.iam.gserviceaccount.com"
PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"

gcloud services enable iamcredentials.googleapis.com sts.googleapis.com --project "$PROJECT_ID"

if ! gcloud iam service-accounts describe "$SA" --project "$PROJECT_ID" >/dev/null 2>&1; then
  gcloud iam service-accounts create "$SA_NAME" --project "$PROJECT_ID" \
    --display-name="Crumb deployer (GitHub Actions)"
fi

# Cloud Run from source (Cloud Build + Artifact Registry), Hosting, Firestore rules and
# indexes, and reading which optional secrets exist.
for role in roles/run.admin roles/cloudbuild.builds.editor roles/artifactregistry.writer \
  roles/storage.admin roles/serviceusage.serviceUsageConsumer roles/firebasehosting.admin \
  roles/firebaserules.admin roles/datastore.indexAdmin roles/secretmanager.viewer; do
  gcloud projects add-iam-policy-binding "$PROJECT_ID" --quiet --condition=None \
    --member="serviceAccount:${SA}" --role="$role" >/dev/null
done
# Deploy the API as its own runtime service account (and nothing else).
gcloud iam service-accounts add-iam-policy-binding "$RUNTIME_SA" --project "$PROJECT_ID" \
  --member="serviceAccount:${SA}" --role=roles/iam.serviceAccountUser >/dev/null

if ! gcloud iam workload-identity-pools describe "$POOL" --project "$PROJECT_ID" \
  --location=global >/dev/null 2>&1; then
  gcloud iam workload-identity-pools create "$POOL" --project "$PROJECT_ID" \
    --location=global --display-name="GitHub Actions"
fi
if ! gcloud iam workload-identity-pools providers describe "$PROVIDER" --project "$PROJECT_ID" \
  --location=global --workload-identity-pool="$POOL" >/dev/null 2>&1; then
  gcloud iam workload-identity-pools providers create-oidc "$PROVIDER" \
    --project "$PROJECT_ID" --location=global --workload-identity-pool="$POOL" \
    --display-name="Crumb repository" \
    --issuer-uri="https://token.actions.githubusercontent.com" \
    --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
    --attribute-condition="assertion.repository == '${GITHUB_REPO}'"
fi

POOL_ID="projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL}"
gcloud iam service-accounts add-iam-policy-binding "$SA" --project "$PROJECT_ID" \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/${POOL_ID}/attribute.repository/${GITHUB_REPO}" \
  >/dev/null

PROVIDER_ID="${POOL_ID}/providers/${PROVIDER}"
echo
echo "Done. Set these GitHub repository variables (Settings → Secrets and variables → Actions → Variables):"
echo "  GCP_PROJECT_ID=${PROJECT_ID}"
echo "  GCP_WORKLOAD_IDENTITY_PROVIDER=${PROVIDER_ID}"
echo "  GCP_DEPLOY_SERVICE_ACCOUNT=${SA}"
echo "  FIREBASE_API_KEY, FIREBASE_APP_ID   from Firebase console → Project settings → Your apps"
echo "  MAPS_EMBED_KEY                      optional, printed by setup-gcp.sh"

if command -v gh >/dev/null 2>&1 && gh auth status >/dev/null 2>&1; then
  read -r -p "Set the first three on ${GITHUB_REPO} now with gh? [y/N] " answer
  if [[ "$answer" =~ ^[Yy]$ ]]; then
    gh variable set GCP_PROJECT_ID --repo "$GITHUB_REPO" --body "$PROJECT_ID"
    gh variable set GCP_WORKLOAD_IDENTITY_PROVIDER --repo "$GITHUB_REPO" --body "$PROVIDER_ID"
    gh variable set GCP_DEPLOY_SERVICE_ACCOUNT --repo "$GITHUB_REPO" --body "$SA"
  fi
fi
