from rest_framework.pagination import PageNumberPagination


class StandardResultsPagination(PageNumberPagination):
    """
    Page-number pagination for list endpoints so responses stay bounded.
    Clients may request up to max_page_size items with ?page_size=.
    """

    page_size = 50
    page_size_query_param = 'page_size'
    max_page_size = 200
