using System.Security.Claims;

using Aether.Ordering.Application.Common.Interfaces;

namespace Aether.Ordering.Worker;

public class CurrentUser(IHttpContextAccessor httpContextAccessor) : IUser
{
    public string Id => httpContextAccessor.HttpContext?.User?.FindFirstValue(ClaimTypes.NameIdentifier);
}
