# Deploying to Vercel

Route: GitHub repo, auto-deploying to a free `.vercel.app` address. Once this is set up, every
`git push` puts your changes live in about twenty seconds.

The repo is already initialised with your first commit, so you're starting from step 1 below and
not from scratch.

---

## Step 0 — move the folder somewhere permanent

Right now the project sits in a temporary Claude working folder. Move it before you do anything
else, or you may lose it:

    mkdir -p ~/Projects
    mv "<this-folder>" ~/Projects/portfolio
    cd ~/Projects/portfolio

Drag-and-drop in Finder works just as well. The `.git` folder travels with it, so nothing breaks.

Check it survived:

    git log --oneline

You should see one commit. If you see `not a git repository`, you moved the wrong folder.

---

## Step 1 — create an empty repo on GitHub

Go to https://github.com/new and fill in:

- **Repository name:** `portfolio` (this becomes part of your URL, so pick something you'd be happy
  for a recruiter to read)
- **Public** — you want people to be able to see this
- **Do NOT** tick "Add a README", "Add .gitignore", or "Choose a license"

That last point matters. Ticking any of those makes GitHub create a commit, and then your push in
step 2 gets rejected as a non-fast-forward. Leave the repo completely empty.

Click **Create repository**. GitHub then shows you a page with a URL like
`https://github.com/YOUR-USERNAME/portfolio.git`. Keep that tab open.

---

## Step 2 — push your code up

From inside the project folder, substituting your actual username:

    git remote add origin https://github.com/YOUR-USERNAME/portfolio.git
    git push -u origin main

**On authentication:** GitHub stopped accepting account passwords over HTTPS in 2021. When it
prompts you for a password, it wants a *personal access token*, not your login password. If you
haven't got one:

1. Go to https://github.com/settings/tokens
2. **Generate new token → Generate new token (classic)**
3. Give it a note like "git cli", set an expiry, and tick the **`repo`** scope
4. Generate it, copy it, and paste it at the password prompt

macOS will remember it in Keychain, so this is a one-time annoyance. Alternatively install GitHub's
own CLI (`brew install gh`, then `gh auth login`) and it handles all of this for you.

**A note on the commit author.** I set the repo's identity to `Varun Shah
<varunshah0010@gmail.com>`. If your GitHub account uses a different email address, that first
commit won't be attributed to your profile and won't show up on your contribution graph. To fix it
before pushing:

    git config user.email "the-email-github-knows@example.com"
    git commit --amend --reset-author --no-edit

---

## Step 3 — create your Vercel account

Go to https://vercel.com/signup and choose **Continue with GitHub**.

Signing up this way rather than with an email address is worth doing: it links the two accounts
immediately, so Vercel can already see your repositories in the next step and you skip a separate
authorisation dance. Pick the **Hobby** plan — free, and more than enough for a static site.

---

## Step 4 — import the repo

On your Vercel dashboard, click **Add New… → Project**. You'll see a list of your GitHub
repositories. Find `portfolio` and click **Import**.

If the list is empty or your repo isn't there, click **Adjust GitHub App Permissions** and grant
Vercel access — either to all repositories, or to just this one.

---

## Step 5 — the configuration screen (the only part with a trap)

Vercel will show a "Configure Project" screen. Set it up like this:

- **Framework Preset:** `Other`
- **Root Directory:** leave it alone (it should show `./`)
- **Build Command:** leave **empty**
- **Output Directory:** leave **empty**
- **Install Command:** leave **empty**
- **Environment Variables:** none

This is the trap: if Vercel guesses a framework and tries to run a build, the deploy either fails
or publishes an empty directory. This project has no build step at all — the files you see are the
files that get served. Preset `Other` with everything blank tells Vercel to just serve the
repository root, which is what you want.

Vercel usually detects this correctly on its own. Check the fields anyway.

Click **Deploy**.

---

## Step 6 — you're live

The build log runs for fifteen or twenty seconds and then you get a confetti screen with a preview
thumbnail. Your site is at:

    https://portfolio-<something>.vercel.app

To get a cleaner address, go to **Settings → Domains**. Vercel will have assigned a couple of
`.vercel.app` addresses automatically; you can add another as long as nobody's taken it. Something
like `varun-shah.vercel.app` reads much better on a CV than the auto-generated one.

Open it on your phone too. The pinned horizontal section behaves differently on touch devices — it
un-pins and becomes a swipe — so it's worth seeing that path actually work.

---

## Step 7 — how to update the site from now on

Edit whatever you want, then:

    git add -A
    git commit -m "describe what you changed"
    git push

That's it. Vercel sees the push and redeploys automatically. You'll get an email when it's done.

Every push also gets its own *preview* URL, separate from your live site, so you can look at a
change before it becomes the version people see. Pushing to a branch other than `main` gives you a
preview without touching production at all:

    git checkout -b trying-something
    # edit, commit
    git push -u origin trying-something

---

## Things that commonly go wrong

**"Updates aren't showing up."** Check the Deployments tab first — if the newest deployment is
green and the site still looks old, it's your browser cache. Hard-refresh with Cmd-Shift-R. The
`vercel.json` in this project deliberately sets `must-revalidate` on the CSS and JS precisely so
this shouldn't happen; the filenames aren't content-hashed, so aggressive caching would mean your
edits stayed invisible for hours.

**"Push rejected — non-fast-forward."** You ticked one of the "add a file" boxes when creating the
repo in step 1. Fix it with:

    git pull --rebase origin main
    git push

**"404 on the CSS, so the page loads unstyled."** Vercel's servers are Linux and case-sensitive;
your Mac isn't. `Style.css` and `style.css` are the same file locally and different files in
production. I've already checked every path in this project matches its real filename exactly, so
this shouldn't bite you — but if you add files later, keep everything lowercase.

**"The copy-email button didn't work locally but works now."** Expected. The clipboard API needs a
secure context, so it silently used a legacy fallback over `file://`. On Vercel you're on HTTPS and
it uses the real API.

**"The background animation is missing."** That's the WebGL shader failing to initialise, most
likely on an old device or with hardware acceleration disabled. The page detects this and falls
back to a CSS gradient on purpose. Check the browser console for a `[shader]` warning if you want
to confirm.

---

## Optional polish, once it's up

Add a social preview image. Save a 1200x630 PNG as `og-image.png` in the project root and add this
inside `<head>` in `index.html`:

    <meta property="og:image" content="https://your-actual-domain.vercel.app/og-image.png">

The URL has to be absolute — relative paths don't work for Open Graph. This is what renders when
you paste your link into LinkedIn or WhatsApp, and right now it'll just show a bare text card.
