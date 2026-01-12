export interface GenerateContentResponse {
    text: string;
    candidates?: any[];
}

export interface GroundingChunk {
    web?: {
        uri: string;
        title: string;
    };
    maps?: {
        uri: string;
        title: string;
    }
}
