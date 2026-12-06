// Generated from DyDanmaku.API OpenAPI. Run pnpm contracts:update; do not edit manually.
export interface paths {
    "/v{version}/danmakus": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Paged list of danmakus
         * @description Returns a paged list of danmakus
         */
        get: operations["DanmakuPagedList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v{version}/danmakus/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Delete danmaku
         * @description Delete a danmaku by ID
         */
        delete: operations["DeleteDanmaku"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v{version}/danmakus/active-job": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Active capture job
         * @description Returns active job
         */
        get: operations["ActiveJob"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v{version}/danmakus/analysis-data": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Danmaku analysis data
         * @description Returns danmaku analysis data. When both startTime and endTime are supplied, startTime must not be later than endTime.
         */
        get: operations["DanmakuAnalysisData"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v{version}/danmakus/capture/jobs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Paged list of capture jobs
         * @description Returns a paged list of capture jobs. When both startTime and endTime are supplied, startTime must not be later than endTime.
         */
        get: operations["CaptureJobPagedList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v{version}/danmakus/capture/jobs/{jobId}/retry": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Manually retry a failed capture job
         * @description Retries only a Failed job by starting a new job for its room and full original duration from now. The old record is unchaged. Running or Stopping jobs for that room cause a conflict. Success confirms preparation and acceptance, not a WebSocket connection.
         */
        post: operations["RetryCaptureJob"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v{version}/danmakus/capture/start": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Starts danmaku capture
         * @description Starts a new danmaku capture session for the specified room
         */
        post: operations["StartCapture"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v{version}/danmakus/capture/stop": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Stops danmaku capture
         * @description Stops an active danmaku capture session for the specified room
         */
        post: operations["StopCapture"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v{version}/danmakus/count": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Get count of data
         * @description Returns the count of all data in the database
         */
        get: operations["GetDataCount"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v{version}/danmakus/rooms": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Paged list of rooms
         * @description Returns a paged list of rooms
         */
        get: operations["RoomPagedList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v{version}/danmakus/stats": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Danmaku stats
         * @description Returns danmaku stats. When both startTime and endTime are supplied, startTime must not be later than endTime.
         */
        get: operations["DanmakuStats"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        CaptureJobDto: {
            createdAt: string;
            /** Format: int32 */
            duration: number | string;
            endTime: null | string;
            failureReason?: null | string;
            /** Format: int32 */
            id: number | string;
            /** Format: int32 */
            roomId: number | string;
            roomName?: null | string;
            startTime: string;
            status: string;
        };
        CaptureRequest: {
            /** Format: int32 */
            duration?: number | string;
            /** Format: int32 */
            roomId?: number | string;
        };
        CaptureStopRequest: {
            /** Format: int32 */
            roomId?: number | string;
        };
        DanmakuStats: {
            hourlyDistributions?: components["schemas"]["HourlyDistribution"][];
            topRooms?: components["schemas"]["TopRoom"][];
            topUsers?: components["schemas"]["TopUser"][];
            /** Format: int32 */
            totalCount?: number | string;
            /** Format: int32 */
            uniqueUsers?: number | string;
        };
        DanmakuWithRoom: {
            content?: null | string;
            createdAt?: string;
            /** Format: int32 */
            fanMedalLevel?: null | number | string;
            fanMedalName?: null | string;
            /** Format: int32 */
            id?: number | string;
            /** Format: int32 */
            roomId?: null | number | string;
            roomName?: string;
            userId?: null | string;
            /** Format: int32 */
            userLevel?: null | number | string;
            userName?: null | string;
        };
        DataCount: {
            /** Format: int32 */
            danmakuCount: number | string;
            /** Format: int32 */
            roomCount: number | string;
            /** Format: int32 */
            userCount: number | string;
        };
        Error: {
            message: string;
            status: components["schemas"]["HttpStatusCode"];
        };
        HourlyDistribution: {
            /** Format: int32 */
            count?: number | string;
            /** Format: int32 */
            hour?: number | string;
        };
        HttpStatusCode: number;
        PagedListResultOfCaptureJobDto: {
            data?: components["schemas"]["CaptureJobDto"][];
            message?: string;
            status?: components["schemas"]["HttpStatusCode"];
            /** Format: int32 */
            total?: number | string;
        };
        PagedListResultOfDanmakuWithRoom: {
            data?: components["schemas"]["DanmakuWithRoom"][];
            message?: string;
            status?: components["schemas"]["HttpStatusCode"];
            /** Format: int32 */
            total?: number | string;
        };
        PagedListResultOfRoomDto: {
            data?: components["schemas"]["RoomDto"][];
            message?: string;
            status?: components["schemas"]["HttpStatusCode"];
            /** Format: int32 */
            total?: number | string;
        };
        ProblemDetails: {
            detail?: null | string;
            instance?: null | string;
            /** Format: int32 */
            status?: null | number | string;
            title?: null | string;
            type?: null | string;
        };
        Result: {
            message?: string;
            status?: components["schemas"]["HttpStatusCode"];
        };
        ResultOfCaptureJobDto: {
            data: null | components["schemas"]["CaptureJobDto"];
            message?: string;
            status?: components["schemas"]["HttpStatusCode"];
        };
        ResultOfDanmakuStats: {
            data: null | components["schemas"]["DanmakuStats"];
            message?: string;
            status?: components["schemas"]["HttpStatusCode"];
        };
        ResultOfDataCount: {
            data: null | components["schemas"]["DataCount"];
            message?: string;
            status?: components["schemas"]["HttpStatusCode"];
        };
        ResultOfIReadOnlyListOfWordFrequency: {
            data: null | components["schemas"]["WordFrequency"][];
            message?: string;
            status?: components["schemas"]["HttpStatusCode"];
        };
        ResultOfRoomDto: {
            data: null | components["schemas"]["RoomDto"];
            message?: string;
            status?: components["schemas"]["HttpStatusCode"];
        };
        RoomDto: {
            createdAt?: string;
            /** Format: int32 */
            id?: number | string;
            /** Format: int32 */
            roomId?: number | string;
            roomName?: string;
        };
        TopRoom: {
            /** Format: int32 */
            count?: number | string;
            /** Format: int32 */
            roomId?: number | string;
            roomName?: null | string;
        };
        TopUser: {
            /** Format: int32 */
            count?: number | string;
            userName?: null | string;
        };
        WordFrequency: {
            /** Format: int32 */
            count?: number | string;
            word?: string;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    DanmakuPagedList: {
        parameters: {
            query: {
                Content?: string;
                EndTime?: string;
                Page: number | string;
                PageSize: number | string;
                RoomId?: number | string;
                Sorter?: string;
                StartTime?: string;
                UserName?: string;
            };
            header?: never;
            path: {
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PagedListResultOfDanmakuWithRoom"];
                };
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result"];
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Internal Server Error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    DeleteDanmaku: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result"];
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result"];
                };
            };
            /** @description Internal Server Error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    ActiveJob: {
        parameters: {
            query: {
                roomId: number | string;
            };
            header?: never;
            path: {
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ResultOfCaptureJobDto"];
                };
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result"];
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result"];
                };
            };
            /** @description Internal Server Error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    DanmakuAnalysisData: {
        parameters: {
            query?: {
                EndTime?: string;
                RoomId?: number | string;
                StartTime?: string;
                TopN?: number | string;
            };
            header?: never;
            path: {
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ResultOfIReadOnlyListOfWordFrequency"];
                };
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result"];
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Internal Server Error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    CaptureJobPagedList: {
        parameters: {
            query: {
                EndTime?: string;
                Page: number | string;
                PageSize: number | string;
                RoomId?: number | string;
                Sorter?: string;
                StartTime?: string;
                Status?: string;
            };
            header?: never;
            path: {
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PagedListResultOfCaptureJobDto"];
                };
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result"];
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Internal Server Error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    RetryCaptureJob: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                jobId: number;
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result"];
                };
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Internal Server Error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    StartCapture: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                version: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CaptureRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ResultOfRoomDto"] | components["schemas"]["RoomDto"];
                };
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Conflict */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Error"];
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Internal Server Error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    StopCapture: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                version: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CaptureStopRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result"];
                };
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result"];
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Not Found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result"];
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Internal Server Error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    GetDataCount: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ResultOfDataCount"];
                };
            };
            /** @description Internal Server Error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    RoomPagedList: {
        parameters: {
            query: {
                Page: number | string;
                PageSize: number | string;
                RoomId?: number | string;
                RoomName?: string;
                Sorter?: string;
            };
            header?: never;
            path: {
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PagedListResultOfRoomDto"];
                };
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result"];
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Internal Server Error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
    DanmakuStats: {
        parameters: {
            query?: {
                EndTime?: string;
                RoomId?: number | string;
                StartTime?: string;
                TopN?: number | string;
            };
            header?: never;
            path: {
                version: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ResultOfDanmakuStats"];
                };
            };
            /** @description Bad Request */
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Result"];
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
            /** @description Internal Server Error */
            500: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["ProblemDetails"];
                };
            };
        };
    };
}
