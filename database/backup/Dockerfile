FROM postgres:16-alpine
RUN apk add --no-cache 7zip \
    && (command -v 7zz || ln -s "$(command -v 7z)" /usr/local/bin/7zz) \
    && 7zz i > /dev/null
