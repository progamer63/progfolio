const MAX_IMAGES = 4;     // images shown per post
const MAX_POSTS = 15;     // how many posts to render before fitting to the box

function getThumbs(embed) {
    if (!embed) return [];
    switch (embed.$type) {
        case 'app.bsky.embed.images#view':
            return embed.images.map(i => ({ src: i.thumb, alt: i.alt, ratio: i.aspectRatio }));
        case 'app.bsky.embed.gallery#view':
            return embed.items.map(i => ({ src: i.thumbnail, alt: i.alt, ratio: i.aspectRatio }));
        case 'app.bsky.embed.video#view':
            return embed.thumbnail ? [{ src: embed.thumbnail, alt: 'video', ratio: embed.aspectRatio }] : [];
        case 'app.bsky.embed.external#view':
            return embed.external.thumb ? [{ src: embed.external.thumb, alt: embed.external.title }] : [];
        case 'app.bsky.embed.recordWithMedia#view':
            return getThumbs(embed.media);
        default:
            return [];
    }
}

// show as many posts as fit inside #bskyPosts (its max-height is set in css)
function fitPosts() {
    const box = document.querySelector('#bskyPosts');
    const posts = [...box.querySelectorAll('.bskyPost')];
    posts.forEach(p => p.style.display = '');      // reset, then re-measure
    const limit = box.clientHeight;                 // capped by max-height
    let full = false;
    posts.forEach(p => {
        if (full || p.offsetTop + p.offsetHeight > limit) {
            full = true;                            // hide this and everything after it
            p.style.display = 'none';
        }
    });
}

// Show all posts, let the scrollbar handle overflow
function showAllPosts() {
    const box = document.querySelector('#bskyPosts');
    const posts = [...box.querySelectorAll('.bskyPost')];
    posts.forEach(p => p.style.display = '');  // show all posts
    fitPosts();
}

function fetchBsky() {
    const box = document.querySelector('#bskyPosts');
    const url = 'https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed'
              + '?actor=prog.gay&filter=posts_no_replies&limit=100';
    fetch(url)
    .then(r => r.json())
    .then(json => {
        const posts = json.feed
            .filter(i => !i.reason)                       // skip reposts
            .map(i => ({ post: i.post, thumbs: getThumbs(i.post.embed) }))
            .filter(p => p.post.record.text || p.thumbs.length)
            .slice(0, MAX_POSTS);

        box.innerHTML = '';
        
        // Call showAllPosts immediately after clearing the box
        showAllPosts();
        
        posts.forEach(({ post, thumbs }) => {
            const a = document.createElement('a');
            a.className = 'bskyPost';
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.href = 'https://bsky.app/profile/prog.gay/post/' + post.uri.split('/').pop();

            if (post.record.text) {
                const text = document.createElement('p');
                text.textContent = post.record.text;
                a.appendChild(text);
            }

            if (thumbs.length) {
                const shown = thumbs.slice(0, MAX_IMAGES);
                const row = document.createElement('div');
                row.className = 'bskyThumbs';

                // the widest image (biggest width/height) is the shortest at a given width,
                // so its height becomes the height of every image in the row
                const ratios = shown.filter(t => t.ratio).map(t => t.ratio.width / t.ratio.height);
                if (ratios.length) {
                    row.style.setProperty('--h', 'calc(var(--thumb-w) / ' + Math.max(...ratios) + ')');
                }

                shown.forEach(t => {
                    const img = document.createElement('img');
                    img.className = 'bskyThumb';
                    img.src = t.src;
                    img.alt = t.alt || '';
                    if (t.ratio) {
                        img.style.setProperty('--ratio', t.ratio.width + ' / ' + t.ratio.height);
                    } else {
                        img.style.width = 'var(--thumb-w)';   // no ratio known (link cards)
                    }
                    row.appendChild(img);
                });
                a.appendChild(row);
            }

            const date = document.createElement('span');
            date.textContent = new Date(post.record.createdAt).toLocaleString([], {
                dateStyle: 'short',
                timeStyle: 'short'
            });
            a.appendChild(date);

            box.appendChild(a);
        });
    })
    .catch(() => { box.textContent = "couldn't reach bluesky"; });
}

document.addEventListener('DOMContentLoaded', () => {
    fetchBsky();
    //setInterval(fetchBsky, 300000); //refresh every 5 minutes
    window.addEventListener('resize', showAllPosts);
});