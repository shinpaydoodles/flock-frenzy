# Publish a clean source copy to the dedicated test project. Keep the main project link in place.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/..").Path
$stage = Join-Path ([IO.Path]::GetTempPath()) ('test-flock-frenzy-' + [guid]::NewGuid().ToString('N'))
$team = 'shinpays-projects'
$project = 'test-flock-frenzy'
New-Item -ItemType Directory -Path $stage | Out-Null
foreach ($name in @('index.html','package.json','package-lock.json','vite.config.ts','tsconfig.json','vercel.json','src','public','scripts')) {
    Copy-Item -LiteralPath (Join-Path $root $name) -Destination $stage -Recurse
}
Push-Location -LiteralPath $stage
try {
    npx --yes vercel link --scope $team --project $project --yes
    if ($LASTEXITCODE -ne 0) {throw 'Could not link the test project.'}
    $linked = Get-Content -Raw .vercel/project.json | ConvertFrom-Json
    if ($linked.projectName -ne $project -or $linked.orgId -ne 'team_v10uPvss4Zwnkygu0vSAB7Es') {throw 'Unexpected Vercel target.'}
    $config = Get-Content -Raw vercel.json | ConvertFrom-Json
    $config | Add-Member -Force -NotePropertyName buildCommand -NotePropertyValue 'npm run build:test'
    $config | Add-Member -Force -NotePropertyName outputDirectory -NotePropertyValue 'dist-test'
    [IO.File]::WriteAllText((Join-Path $stage 'vercel.json'), ($config | ConvertTo-Json))
    $revision = (git -C $root rev-parse HEAD).Trim()
    npx --yes vercel deploy --meta "sourceRevision=$revision" --prod --scope $team --yes
    if ($LASTEXITCODE -ne 0) {throw 'Test deployment failed.'}
} finally { Pop-Location }
