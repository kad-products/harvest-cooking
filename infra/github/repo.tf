module "repo" {
  source = "github.com/kad-products/platform//open-tofu/modules/github-repo?ref=v1.24.0"

  repo_name        = var.repo_name
  repo_description = "App behind harvest.cooking"
  is_product       = true
  required_checks = [
    "lint-commits / lint-commits",
    "run-tests / run-tests",
    "lint-code / lint-code",
    "create-release-dry-run / create-release-dry-run",
    "plan-github-setup / plan-open-tofu",
  ]
}
