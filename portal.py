
import os
from flask import Flask, render_template

app = Flask(
    __name__,
    template_folder="portal_templates",
    static_folder="portal_static"
)

# Alamat frontend Project 1
PROJECT1_URL = os.getenv(
    "PROJECT1_URL",
    "http://localhost:5173/"
)

# Alamat aplikasi Project 2
PROJECT2_URL = os.getenv(
    "PROJECT2_URL",
    "http://127.0.0.1:5000"
)


@app.route("/")
def portal():
    return render_template(
        "portal.html",
        project1_url=PROJECT1_URL,
        project2_url=PROJECT2_URL
    )


if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=8000,
        debug=True
    )
