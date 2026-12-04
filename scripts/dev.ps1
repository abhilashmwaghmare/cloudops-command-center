param(
    [ValidateSet("up", "up-full", "down", "ps", "logs", "restart", "smoke")]
    [string]$Action = "ps",
    [string]$Service = ""
)

switch ($Action) {
    "up"      { docker compose up -d --build }
    "up-full" { docker compose --profile kafka --profile observability up -d --build }
    "down"    { docker compose --profile kafka --profile observability down }
    "ps"      { docker compose ps }
    "logs"    { if ($Service) { docker compose logs -f $Service } else { docker compose logs -f --tail=100 } }
    "restart" { if ($Service) { docker compose restart $Service } else { docker compose restart } }
    "smoke"   { python scripts/smoke_test.py }
}
