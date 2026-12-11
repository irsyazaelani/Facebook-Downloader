#!/usr/bin/env python3
"""
ZaeCore Facebook Engine (Python / Flask) — Vercel & Local Ready
Multi-strategy resolver:
  1. yt-dlp (handles facebook.com, fb.watch, Reels, and Watch videos)
  2. Public HTML / OG fallback for direct HD/SD MP4 streams
"""

import html as html_lib
import os
import re
import uuid
from pathlib import Path
from urllib.parse import urlparse

import requests
from flask import Flask, jsonify, request, send_from_directory, Response, abort

try:
    import yt_dlp
    HAS_YTDLP = True
except ImportError:
    HAS_YTDLP = False

BASE_DIR = Path(__file__).resolve().parent
app = Flask(__name__, static_folder=str(BASE_DIR), static_url_path="")

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/129.0.0.0 Safari/537.36"
)


def is_valid_facebook_url(url: str) -> bool:
    if not url:
        return False
    try:
        parsed = urlparse(url.strip())
        if parsed.scheme not in ("http", "https"):
            return False
        host = (parsed.netloc or "").lower()
        return any(d in host for d in ("facebook.com", "fb.watch", "fb.com"))
    except Exception:
        return False


def format_duration(seconds) -> str:
    try:
        sec = int(float(seconds or 0))
    except (TypeError, ValueError):
        return "--"
    if sec <= 0:
        return "--"
    m, s = divmod(sec, 60)
    return f"{m}:{s:02d}"


def format_bytes(num) -> str:
    try:
        num = float(num or 0)
    except (TypeError, ValueError):
        return ""
    if num <= 0:
        return ""
    for unit in ("B", "KB", "MB", "GB"):
        if num < 1024:
            return f"{num:.1f} {unit}" if unit != "B" else f"{int(num)} B"
        num /= 1024
    return f"{num:.1f} TB"


def fetch_via_ytdlp(url: str) -> dict:
    if not HAS_YTDLP:
        raise RuntimeError("yt-dlp tidak tersedia.")

    ydl_opts = {
        "quiet": True,
        "no_warnings": True,
        "skip_download": True,
        "noplaylist": True,
        "http_headers": {"User-Agent": USER_AGENT},
    }

    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(url, download=False)

    formats = info.get("formats") or []
    qualities = []
    seen = set()

    # Progressive MP4 (Video + Audio)
    progressive = [
        f for f in formats
        if f.get("url")
        and f.get("vcodec") not in (None, "none")
        and f.get("acodec") not in (None, "none")
    ]
    progressive.sort(key=lambda f: (f.get("height") or 0, f.get("tbr") or 0), reverse=True)

    for f in progressive:
        h = f.get("height") or 0
        key = f"prog_{h}"
        if key in seen:
            continue
        seen.add(key)
        ext = f.get("ext") or "mp4"
        label = f"{h}p HD (MP4)" if h >= 720 else (f"{h}p SD (MP4)" if h > 0 else "HD Video (MP4)")
        sz = format_bytes(f.get("filesize") or f.get("filesize_approx"))
        qualities.append({
            "id": key,
            "label": label,
            "badge": sz or "Video + Audio",
            "type": "video",
            "ext": ext,
            "url": f.get("url"),
        })

    # Fallback direct URL if progressive list is empty
    if not qualities and info.get("url"):
        qualities.append({
            "id": "direct_mp4",
            "label": "HD Video (MP4)",
            "badge": "Direct MP4",
            "type": "video",
            "ext": "mp4",
            "url": info.get("url"),
        })

    # Audio-only stream if available
    audio_streams = [
        f for f in formats
        if f.get("url")
        and f.get("vcodec") in (None, "none")
        and f.get("acodec") not in (None, "none")
    ]
    audio_streams.sort(key=lambda f: f.get("abr") or 0, reverse=True)
    if audio_streams:
        a = audio_streams[0]
        ext = a.get("ext") or "m4a"
        qualities.append({
            "id": f"audio_{ext}",
            "label": f"Audio Only ({ext.upper()})",
            "badge": format_bytes(a.get("filesize") or a.get("filesize_approx")) or "Audio",
            "type": "audio",
            "ext": ext,
            "url": a.get("url"),
        })

    if not qualities:
        raise RuntimeError("Tidak ditemukan stream video pada link Facebook ini.")

    preview_video = next((q["url"] for q in qualities if q["type"] == "video"), "")
    return {
        "engine": "zaecore-fb",
        "id": str(info.get("id") or uuid.uuid4().hex[:10]),
        "url": url,
        "caption": info.get("title") or info.get("description") or "Facebook Video",
        "cover": info.get("thumbnail") or "",
        "preview_video": preview_video,
        "creator": {
            "name": info.get("uploader") or info.get("channel") or "Facebook Creator",
            "handle": "facebook.com",
        },
        "stats": {
            "views": info.get("view_count") or 0,
            "likes": info.get("like_count") or 0,
            "duration": format_duration(info.get("duration") or 0),
        },
        "qualities": qualities,
    }


def fetch_via_html(url: str) -> dict:
    """Fallback HTML parser for public Facebook video pages."""
    resp = requests.get(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
        },
        timeout=15,
        allow_redirects=True,
    )
    resp.raise_for_status()
    text = resp.text

    hd_m = re.search(r'"browser_native_hd_url"\s*:\s*"([^"]+)"', text) or re.search(r'"playable_url_quality_hd"\s*:\s*"([^"]+)"', text)
    sd_m = re.search(r'"browser_native_sd_url"\s*:\s*"([^"]+)"', text) or re.search(r'"playable_url"\s*:\s*"([^"]+)"', text)
    title_m = re.search(r'<meta\s+property="og:title"\s+content="([^"]+)"', text)
    img_m = re.search(r'<meta\s+property="og:image"\s+content="([^"]+)"', text)

    def decode_url(m):
        if not m:
            return ""
        raw = m.group(1).replace("\\/", "/")
        try:
            return raw.encode("utf-8").decode("unicode_escape")
        except Exception:
            return raw

    hd_url = decode_url(hd_m)
    sd_url = decode_url(sd_m)

    qualities = []
    if hd_url:
        qualities.append({"id": "fb_hd", "label": "HD Video (MP4)", "badge": "HD MP4", "type": "video", "ext": "mp4", "url": hd_url})
    if sd_url and sd_url != hd_url:
        qualities.append({"id": "fb_sd", "label": "SD Video (MP4)", "badge": "SD MP4", "type": "video", "ext": "mp4", "url": sd_url})

    if not qualities:
        raise RuntimeError("Video tidak ditemukan. Pastikan postingan Facebook bersifat publik.")

    return {
        "engine": "zaecore-fb-html",
        "id": uuid.uuid4().hex[:10],
        "url": url,
        "caption": html_lib.unescape(title_m.group(1)) if title_m else "Facebook Video",
        "cover": html_lib.unescape(img_m.group(1)) if img_m else "",
        "preview_video": hd_url or sd_url,
        "creator": {
            "name": "Facebook Post",
            "handle": "facebook.com",
        },
        "stats": {
            "views": 0,
            "likes": 0,
            "duration": "--",
        },
        "qualities": qualities,
    }


@app.route("/")
def serve_index():
    return send_from_directory(BASE_DIR, "index.html")


@app.route("/api/health", methods=["GET"])
def api_health():
    return jsonify({
        "ok": True,
        "engine": "ZaeCore Engine v2.4",
        "ytdlp": HAS_YTDLP,
    })


@app.route("/api/inspect", methods=["POST"])
def api_inspect():
    body = request.get_json(silent=True) or {}
    url = (body.get("url") or "").strip()
    if not is_valid_facebook_url(url):
        return jsonify({"ok": False, "error": "Paste link Facebook yang valid (facebook.com atau fb.watch)."}), 400

    ytdlp_err = None
    if HAS_YTDLP:
        try:
            return jsonify({"ok": True, "data": fetch_via_ytdlp(url)})
        except Exception as e:
            ytdlp_err = str(e)

    try:
        return jsonify({"ok": True, "data": fetch_via_html(url)})
    except Exception as e2:
        msg = ytdlp_err or str(e2)
        return jsonify({"ok": False, "error": f"Gagal mengambil video Facebook: {msg}"}), 502


@app.route("/api/proxy", methods=["GET"])
def api_proxy():
    target = (request.args.get("url") or "").strip()
    if not target or not target.startswith(("http://", "https://")):
        abort(400)
    try:
        upstream = requests.get(
            target,
            headers={"User-Agent": USER_AGENT, "Referer": "https://www.facebook.com/"},
            timeout=15,
        )
        return Response(
            upstream.content,
            status=upstream.status_code,
            content_type=upstream.headers.get("Content-Type", "image/jpeg"),
        )
    except Exception:
        abort(502)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "5000"))
    print(f"ZaeLabs Facebook Downloader running at http://127.0.0.1:{port}")
    app.run(host="0.0.0.0", port=port, debug=False, threaded=True)
