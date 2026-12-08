# =====================================================
# TARGET 1: PORTAL UTAMA
# =====================================================
FROM python:3.12-slim AS portal

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt gunicorn

COPY portal.py .
COPY portal_templates ./portal_templates
COPY portal_static ./portal_static

EXPOSE 8000

CMD ["gunicorn", "--bind", "0.0.0.0:8000", "--workers", "2", "portal:app"]


# =====================================================
# TARGET 2: BACKEND PROJECT 1 - FASTAPI
# =====================================================
FROM python:3.12-slim AS project1-backend

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

COPY project1/backend/requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

COPY project1/backend/app ./app

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]


# =====================================================
# TARGET 3: FRONTEND PROJECT 1 - REACT + VITE
# =====================================================
FROM node:22-alpine AS frontend-build

WORKDIR /app

COPY project1/frontend/package*.json ./

RUN npm install

COPY project1/frontend/ ./

RUN npm run build


FROM nginx:alpine AS project1-frontend

COPY project1/frontend/nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=frontend-build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]


# =====================================================
# TARGET 4: PROJECT 2 - FLASK ANALISIS KO-SITASI
# =====================================================
FROM python:3.12-slim AS project2

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt gunicorn

COPY project2/ ./

EXPOSE 5000

CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "2", "app:app"]
