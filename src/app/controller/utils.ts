import { createPartFromUri, GoogleGenAI } from "@google/genai";

const generateTeachingMaterialFromFile = async (file: File) => {

    const ai = new GoogleGenAI({
        apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY,
    });
    const myfile = await ai.files.upload({
        file: file,
    });
    console.log("Uploaded file:", myfile);
    if(!myfile.uri || !myfile.mimeType){
        throw new Error("Failed to upload file");
    }
    const config = {
        thinkingConfig: {
            thinkingBudget: -1,
        },
        responseMimeType: "text/plain",
        systemInstruction: [
            {
                text: `Your task is to take teaching materials from lecturer. It's can be slide or book or paper. You have to make it to text script. You have to include with data come from which page. Just return the script no need to include any other text.`,
            },
        ],
    };
    const model = "gemini-2.5-flash";
    const response = await ai.models.generateContentStream({
        model,
        config,
        contents: [
            createPartFromUri(myfile.uri,myfile.mimeType),
        ],
    });
    let result = "";
    for await (const chunk of response) {
        console.log(chunk.text);
        result += chunk.text;
    }
    return result;

    // return response.json();
};

export { generateTeachingMaterialFromFile };
