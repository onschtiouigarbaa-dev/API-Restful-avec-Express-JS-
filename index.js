const express = require('express');
const db = require('./database');

const session = require('express-session');
const Keycloak = require('keycloak-connect');

const swaggerUi = require("swagger-ui-express");
const YAML = require("yamljs");

const app = express();
app.use(express.json());

const PORT = 3000;

// 🔹 Session
const memoryStore = new session.MemoryStore();

app.use(session({
    secret: 'api-secret',
    resave: false,
    saveUninitialized: true,
    store: memoryStore
}));

// 🔹 Keycloak
const keycloak = new Keycloak({ store: memoryStore }, './keycloak-config.json');

app.use(keycloak.middleware());


// 🔸 Route publique
app.get('/', (req, res) => {
    res.json("API Personnes fonctionne !");
});


// 🔸 Route test sécurisée
app.get('/secure', keycloak.protect(), (req, res) => {
    res.json({ message: 'Vous êtes authentifié !' });
});


// 🔸 GET ALL
app.get('/personnes', keycloak.protect(), (req, res) => {
    db.all("SELECT * FROM personnes", [], (err, rows) => {
        if (err) {
            res.status(400).json({ error: err.message });
            return;
        }
        res.json({ message: "success", data: rows });
    });
});


// 🔸 GET BY ID
app.get('/personnes/:id', keycloak.protect(), (req, res) => {
    const id = req.params.id;

    db.get("SELECT * FROM personnes WHERE id = ?", [id], (err, row) => {
        if (err) {
            res.status(400).json({ error: err.message });
            return;
        }
        res.json({ message: "success", data: row });
    });
});


// 🔸 POST
app.post('/personnes', keycloak.protect(), (req, res) => {
    const { nom, adresse } = req.body;

    if (!nom) {
        return res.status(400).json({ error: "Nom obligatoire" });
    }

    db.run(`INSERT INTO personnes (nom, adresse) VALUES (?, ?)`,
        [nom, adresse],
        function (err) {
            if (err) {
                res.status(400).json({ error: err.message });
                return;
            }

            res.json({
                message: "success",
                data: { id: this.lastID }
            });
        }
    );
});


// 🔸 PUT
app.put('/personnes/:id', keycloak.protect(), (req, res) => {
    const id = req.params.id;
    const { nom, adresse } = req.body;

    db.run(`UPDATE personnes SET nom = ?, adresse = ? WHERE id = ?`,
        [nom, adresse, id],
        function (err) {
            if (err) {
                res.status(400).json({ error: err.message });
                return;
            }

            res.json({ message: "updated" });
        }
    );
});


// 🔸 DELETE
app.delete('/personnes/:id', keycloak.protect(), (req, res) => {
    const id = req.params.id;

    db.run(`DELETE FROM personnes WHERE id = ?`,
        [id],
        function (err) {
            if (err) {
                res.status(400).json({ error: err.message });
                return;
            }

            res.json({ message: "deleted" });
        }
    );
});


// 🔹 Swagger (documentation)
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(YAML.load("./openapi.yaml")));


// 🔹 Lancement serveur
app.listen(PORT, () => {
    console.log(`Serveur lancé sur http://localhost:${PORT}`);
});