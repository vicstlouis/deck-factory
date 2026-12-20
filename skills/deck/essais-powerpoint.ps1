# Ouvre un .pptx dans le vrai PowerPoint, en lecture seule et sans fenêtre, le mesure, exporte des images, puis ferme SEULEMENT cette présentation.
# Jamais de Quit, jamais de Stop-Process : le PowerPoint de la personne reste ouvert tel quel.
param([Parameter(Mandatory)][string]$Fichier, [string]$Images = "")
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$ErrorActionPreference = "Stop"
$app = New-Object -ComObject PowerPoint.Application
$pres = $null
try {
  $pres = $app.Presentations.Open($Fichier, -1, 0, 0)   # lecture seule, sans titre = non, sans fenêtre
  Write-Output ("Ouvert sans réparation : {0} diapos, {1} x {2} pt" -f $pres.Slides.Count, $pres.PageSetup.SlideWidth, $pres.PageSetup.SlideHeight)
  if ($Images) { New-Item -ItemType Directory -Force $Images | Out-Null }
  $graphiques = 0; $debord = 0
  foreach ($s in $pres.Slides) {
    $nbG = 0; $deb = @(); $police = ""
    foreach ($sh in $s.Shapes) {
      if ($sh.HasChart -eq -1) { $nbG++ }
      if ($sh.HasTextFrame -eq -1 -and $sh.TextFrame.HasText -eq -1) {
        $tr = $sh.TextFrame.TextRange
        if ($sh.Type -eq 14 -and $sh.PlaceholderFormat.Type -eq 1 -and -not $police) { $police = $tr.Font.Name }   # titre
        $mh = $sh.TextFrame.MarginTop + $sh.TextFrame.MarginBottom
        if ($tr.BoundHeight + $mh -gt $sh.Height + 3) { $deb += ("« {0} » ({1:N0} > {2:N0} pt)" -f ($tr.Text.Substring(0, [Math]::Min(30, $tr.Text.Length))), ($tr.BoundHeight + $mh), $sh.Height) }
      }
    }
    $graphiques += $nbG; $debord += $deb.Count
    Write-Output ("Diapo {0} : modèle {1}, police du titre {2}, graphiques natifs {3}, textes qui débordent {4} {5}" -f $s.SlideIndex, $s.CustomLayout.Name, $police, $nbG, $deb.Count, ($deb -join " ; "))
    if ($Images) { $s.Export((Join-Path $Images ("diapo{0:D2}.png" -f $s.SlideIndex)), "PNG", 960, 540) }
  }
  Write-Output ("TOTAL : graphiques natifs (HasChart) {0}, débordements {1}" -f $graphiques, $debord)
}
finally { if ($pres) { $pres.Close() } }
