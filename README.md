# Search Fragments Check Notes

[![GitHub stars](https://img.shields.io/github/stars/Searchfragments/search-fragments-check-notes-action?style=social)](https://github.com/Searchfragments/search-fragments-check-notes-action/stargazers) [![Free at searchfragments.com](https://img.shields.io/badge/free-searchfragments.com-2f6fed)](https://searchfragments.com)

Cross-check Markdown notes and second-brain pages against every AI and primary source. Each point comes back **Found**, **Leads**, **Contradicted**, or **Not reachable**, with sources.

This Action reads the Markdown files changed in a pull request or push, sends each note to [Search Fragments](https://searchfragments.com), and posts one comment per checked note.

## Setup

```yaml
- uses: Searchfragments/search-fragments-check-notes-action@v1
  with:
    github_token: ${{ github.token }}
```

Full workflow:

```yaml
name: Check notes
on:
  pull_request:
    paths:
      - '**/*.md'

permissions:
  contents: read
  pull-requests: write

jobs:
  check-notes:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: Searchfragments/search-fragments-check-notes-action@v1
        with:
          github_token: ${{ github.token }}
          api_key: ${{ secrets.SEARCH_FRAGMENTS_API_KEY }}
```

`api_key` is optional. Without it, anonymous limits apply. GitHub-hosted runners share IP addresses, so a run that hits the daily free limit posts this comment and leaves the job green:

> Search Fragments daily free limit reached; add an api_key secret or re-run tomorrow

## Inputs

| Input | Default | What it does |
|---|---|---|
| `paths` | `**/*.md` | Comma- or newline-separated glob pattern(s) for changed Markdown files. |
| `max_notes` | `10` | Maximum changed notes checked per run. |
| `fail_on` | `none` | `none` or `contradicted`. `contradicted` fails the job only when a checked note has a Contradicted verdict. |
| `write_verdict_block` | `false` | When `true`, insert or update a `<!-- search-fragments:start -->` … `<!-- search-fragments:end -->` verdict block in each checked note. |
| `api_key` | `''` | Optional repo secret. Sent as `Authorization: Bearer` when present. |

Also accepted: `github_token` (default `${{ github.token }}`) and `run_tag` (optional measurement tag).

Notes over 100,000 characters are skipped, and the pull request comment says so.

## Privacy

Note text is sent to `searchfragments.com` for checking. Document text is not stored in the logs.

If Search Fragments saves you a search, a ⭐ on this repo helps other people find it.

## Support

Questions: [hello@searchfragments.com](mailto:hello@searchfragments.com)

MIT licensed.
