---
group: personal
featured: true
title: "reijn.dev"
description: "Hoe ik deze tweetalige Hugo-site 79% lichter maakte en naar Cloudflare verhuisde."
date: 2019-10-07T14:04:09+01:00
draft: false
tags: 
  - Web
  - Hugo
  - Development
---

## Het probleem

De homepage verstuurde 387 KB voor een foto, een naam en een paar links. Op een gesimuleerde telefoon duurde het 3,54 seconden voordat het grootste element in beeld kwam. Hoeveel daarvan zat in het thema en hoeveel in de inhoud?

## De aanpak

Ik nam het thema op in deze repository, verwijderde Google Analytics en liet Hugo de bestanden verwerken. Ik schrijf in Markdown en publiceer statische HTML in twee talen. GitHub Actions bouwt de site en zet die op Cloudflare Workers.

## Het resultaat

Bij de [vergelijking in oktober 2026]({{< relref "/posts/2026/site-results" >}}) verstuurde de homepage 84 KB en verscheen het grootste element na 1,50 seconden. Door beide versies onder dezelfde omstandigheden te bouwen kon ik vier soorten pagina’s vergelijken.

[Lees over de migratie]({{< relref "/posts/2026/cloudflare-migration" >}}) · [Broncode op GitHub](https://github.com/Reijnn/reijn.dev)
