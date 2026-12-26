FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY google_login.py database.py schema.sql analysis.py accounts.py history.py app.py report.py matching.py semantic.py writing.py careers.py ./
COPY models/ models/
COPY web/ web/
COPY examples/ examples/
ENV RESUMEIQ_DATA_DIR=/data
RUN mkdir /data && chown 10001:10001 /data
VOLUME ["/data"]
USER 10001
EXPOSE 8765
CMD ["python","-m","uvicorn","app:app","--host","0.0.0.0","--port","8765"]
