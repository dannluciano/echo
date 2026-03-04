# echo
Echo Web Server

## Run

```bash
node server.js
```

Server defaults to port `3000`. Override with:

```bash
PORT=8080 node server.js
```

## Usage

### JSON format

```bash
curl "http://localhost:3000/?format=json"
```

### Text format

```bash
curl "http://localhost:3000/?format=text"
```
