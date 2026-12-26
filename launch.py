"""Start a local copy, even if another project is already using 8765."""

import socket
import threading
import time
import webbrowser

import uvicorn

from app import app


def local_socket(port=8765):
    listener = socket.socket()
    try:
        listener.bind(("127.0.0.1", port))
    except OSError:
        # Let the OS pick a free port when the default is already taken.
        listener.bind(("127.0.0.1", 0))
    return listener


def open_after_startup(server, url):
    while not server.started:
        if server.should_exit:
            return
        time.sleep(0.1)
    webbrowser.open(url)


def main():
    with local_socket() as listener:
        port = listener.getsockname()[1]
        url = f"http://127.0.0.1:{port}/"
        config = uvicorn.Config(app, host="127.0.0.1", port=port, access_log=False)
        server = uvicorn.Server(config)
        print(
            f"\nResumeIQ 5.0   {url}\nKeep this window open. Press Ctrl+C to stop.\n",
            flush=True,
        )
        threading.Thread(
            target=open_after_startup, args=(server, url), daemon=True
        ).start()
        server.run(sockets=[listener])


if __name__ == "__main__":
    main()
