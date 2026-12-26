---
group: personal
featured: true
title: "reijn.dev"
description: "How I cut page weight by 79% on this bilingual Hugo site and moved hosting to Cloudflare."
date: 2019-10-07T14:04:09+01:00
draft: false
tags: 
  - Web
  - Hugo
  - Development
---

## The problem

My homepage transferred 387 KB for a portrait, a name and a handful of links. On a simulated phone, the largest element took 3.54 seconds to appear. I wanted to find out which costs came from the theme and which came from the content.

## What changed

I took the theme into this repository, removed Google Analytics and moved asset processing into Hugo. That lets me write in Markdown and ship static HTML in two languages. GitHub Actions builds the site and deploys it to Cloudflare Workers.

## The result

In the [October 2026 comparison]({{< relref "/posts/2026/site-results" >}}), the homepage transferred 84 KB and its largest element appeared in 1.50 seconds. Rebuilding both versions under the same conditions made it possible to compare the changes across four page types.

[Read about the migration]({{< relref "/posts/2026/cloudflare-migration" >}}) · [Source on GitHub](https://github.com/Reijnn/reijn.dev)
