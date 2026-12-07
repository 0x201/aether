using System.Net;
using Result = Aether.SharedKernel.Models.Result;

namespace Aether.SharedKernel.Utils;

public static class RequestValidation
{
    public static Result? ValidatePagination(int page, int pageSize)
    {
        return page <= 0 || pageSize <= 0
            ? Result.Failure(HttpStatusCode.BadRequest, "Invalid page or page size")
            : null;
    }

    public static Result? ValidateTimeRange(DateTimeOffset? startTime, DateTimeOffset? endTime)
    {
        return startTime.HasValue && endTime.HasValue && startTime > endTime
            ? Result.Failure(HttpStatusCode.BadRequest, "Invalid time range")
            : null;
    }
}