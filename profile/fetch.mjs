import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log('GITHUB_TOKEN not set. Skipping GitHub GraphQL fetch; render will use sample data.');
    process.exit(0);
  }

  const configRaw = await fs.readFile(path.join(__dirname, 'config.json'), 'utf8');
  const config = JSON.parse(configRaw);
  const login = config.username;

  const query = `
    query($login: String!) {
      user(login: $login) {
        followers {
          totalCount
        }
        repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
          totalCount
          nodes {
            stargazerCount
            languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node {
                  name
                  color
                }
              }
            }
          }
        }
        pullRequests {
          totalCount
        }
        issues {
          totalCount
        }
        contributionsCollection {
          totalCommitContributions
          restrictedContributionsCount
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
                contributionLevel
              }
            }
          }
        }
      }
    }
  `;

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards-fetcher'
    },
    body: JSON.stringify({ query, variables: { login } })
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub GraphQL API error (${res.status}): ${text}`);
  }

  const json = await res.json();
  if (json.errors) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  const user = json.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${login}" not found.`);
  }

  const stars = user.repositories.nodes.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);
  const langMap = new Map();
  for (const repo of user.repositories.nodes) {
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node.name;
      const prev = langMap.get(name) || { name, color: edge.node.color || '#E1141A', size: 0 };
      prev.size += edge.size;
      langMap.set(name, prev);
    }
  }
  const languages = Array.from(langMap.values()).sort((a, b) => b.size - a.size);

  const output = {
    fetchedAt: new Date().toISOString(),
    username: login,
    stats: {
      commits: user.contributionsCollection.totalCommitContributions + user.contributionsCollection.restrictedContributionsCount,
      prs: user.pullRequests.totalCount,
      issues: user.issues.totalCount,
      stars,
      repos: user.repositories.totalCount,
      followers: user.followers.totalCount
    },
    languages,
    calendar: user.contributionsCollection.contributionCalendar
  };

  const dataDir = path.join(__dirname, 'data');
  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(path.join(dataDir, 'github.json'), JSON.stringify(output, null, 2), 'utf8');
  console.log(`Saved GitHub data for ${login} to profile/data/github.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
