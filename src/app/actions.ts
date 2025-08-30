"use server";
import { Storage } from "@google-cloud/storage";
const storage = new Storage({
    credentials: {
        client_id: "107854353491481324164",
        client_email: "drive-501@snp-smart-controller.iam.gserviceaccount.com",
        private_key:
            "-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQCRCiQh2XnUx4vo\nFnif6Y/snJRPg9e+pNzR/AFx5rYfOZjOlxwVH1u9bSonslWN5nooYfEaQOH7kwXX\njUKhfiECs/88JzlfEqIb+ityLNU/PNZbHjMnTgF8NrGXncCDcMhAKon7w4I8mn01\nMlzJEp2dDlEj2JkzxlNUgh1SNAm9g3kztc+eV1gdwBu+8LTo1JtseymdsNLHO2UN\nK3VYbbFuiovBaYDC1iwNrYLlfDL9SbJBoAT3be8veMSzc3C/zuaFjhrBx50p8Kd2\n+PqO7rd7anzZm+EXicnAzOO/QZuIQj9AVCciUjHNVN60LmtaUVLoHzBzEA/BZU6X\nrPboDknLAgMBAAECggEAQQ84/PwWI8Ws8tsdmbHFrx/fgTmFTc2bBhBSP5r7Z89I\nxabP4IOz/akZpzveF6xicHnakmm3VMdy7+k8Eb/Ho/RE0eFQYV602/LgiTMmJtst\n1iqaTI+3p9XK3NVU9UDierH6OjZNVc0AzBt+tm1EyR4SdI9kzW4xk+9XoreYBOtn\nA2nXQ9Q2rNBnwEfJjgKNwHVq2grs1BvIdPLMEjc1TwBy6a+NV4kdwhh4RdXgFSH/\nus0UctKKHskRaYRXFKECOJ2X785du+hjWDUo0o12BukeiMYOVw+diyBijTutnQtY\nK/30N5R41boIxktNrkcxHghg9aOjzT8RTmTNWPvPHQKBgQDMrnlGruwpPhHusRmp\nGVHQOKEDgJH3/Dpz5XRPk6zCPaUoCv9joomRq8vPSP16idlkvrRzab0G65aXby4E\npJZnH58p34AHwz27aZBBjZdZP+mYhJeE9dZkuJxzBRdc+z2TqmYR3jer1KksZPGb\njOEqjzmMLw8g2RZ9dWnI5Ew8BwKBgQC1Z4nQgbMZlPesPqhyDR7i6jj/A6EPps+z\nZzI3YX6wz+oocpPngArK3i5Lwjwy+KFYJnZYUczjJo6SYajDzYH6nBiElb/GLqf0\ny2sJ7uqkEJaMvKyxdmbUv2gRIbQrvlZvKkKsRUuEO3s3w7jwX/j12cUjZrR+MqoH\n38LZUgNbHQKBgBvZXWztnfpalKwKcrhcVpJjMh084B+CtR1RygqNyELBingxTuBq\nnBcy7c8tWjfTC742aG0PpQWNBndiTDubfU9YsRpMa6oiuYKHcXZJ4p7lIE59M/SG\nUn5v0/GebrhbAtzVoX+q4Z5CmCYPMgR9HaHhzO2y9Xb9sp6tXBBWZ7z/AoGBAI8o\nztIGCVm+/laofDbFtAJP5fsa2hiIBJIIdtDN2DWhX6HcCm0/10SSYubWurtfC7WN\nZQf+RjtdSlarS4x6uoEUfyTjKR015MaDYk3MhtBDZwxaOc8zKaPsCiy69H0xEPVZ\n3JQne5k3d95iT6kjlE4xNirh+r89LIJaTGNFHfDhAoGABvgVHsV4vAkZSPiiBzyr\nx2gsfACMcr02XP1gIS5ccMfLZI/Yu1RKiBRghX4hawFu1jHKSw6Ctcz4YR0AAdMo\ngX+MQXTpdi13MSX5WyHsmwgyMFeV/szkpf219NMlUn+gxa28DnvYMxcsUlcdYHoP\nwAl+4qbXfif+YJB+mUg6Zww=\n-----END PRIVATE KEY-----\n",
    },
});

export async function uploadPhoto(base64: string) {
    try {
        const match = base64.match(/^data:(.+);base64,(.*)$/);
        if (!match) {
            throw new Error(
                "Invalid Base64 string format. It must include the data URI prefix."
            );
        }

        const fileName = `${Date.now()}_ai.png`;
        // const contentType = match[1]; // e.g., "image/png"
        const data = match[2]; // The pure Base64 data
        await storage
            .bucket("ai_companion_2")
            .file(fileName)
            .save(Buffer.from(data, "base64"));

        const [url] = await storage
            .bucket("ai_companion_2")
            .file(fileName)
            .getSignedUrl({
                version: "v4",
                action: "read",
                expires: Date.now() + 604800,
            });
        return url;
    } catch (error) {
        console.log(error);
    }

    // console.log("test");
}
